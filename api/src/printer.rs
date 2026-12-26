//! Pengaturan printer struk dan perintah cetak. Printer menempel di komputer yang menjalankan API,
//! jadi tablet pun mencetak lewat komputer itu. Pengaturannya disimpan di file, bukan database,
//! karena hanya berlaku untuk komputer ini.

use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    auth::{CurrentUser, Owner},
    common::{Body, required},
    error::ApiError,
    now_local, receipt, sales,
    transport::{self, Device, Kind},
};

#[derive(Deserialize, Serialize)]
pub struct PrinterConfig {
    kind: Kind,
    target: String,
    name: String,
    /// Lebar kertas dalam milimeter.
    paper: u8,
    cut: bool,
    auto_print: bool,
}

impl PrinterConfig {
    async fn validate(mut self) -> Result<Self, ApiError> {
        self.target = required(&self.target, 255, "Printer")?;
        self.name = required(&self.name, 255, "Nama printer")?;
        if ![58, 80].contains(&self.paper) {
            return Err(ApiError::invalid("Lebar kertas harus 58 atau 80 mm."));
        }
        let known = match self.kind {
            Kind::Network => {
                if transport::network_address(&self.target).is_none() {
                    return Err(ApiError::invalid(
                        "Isi alamat IP printer di jaringan toko, misalnya 192.168.1.50.",
                    ));
                }
                true
            }
            kind => transport::devices()
                .await
                .iter()
                .any(|device| device.kind == kind && device.target == self.target),
        };
        if known {
            Ok(self)
        } else {
            Err(ApiError::invalid(
                "Printer itu tidak terdeteksi lagi. Cari ulang printernya.",
            ))
        }
    }

    fn width(&self) -> usize {
        if self.paper == 80 { 48 } else { 32 }
    }

    async fn print(&self, state: &AppState, bytes: Vec<u8>) -> Result<(), ApiError> {
        // Dua struk yang dikirim bersamaan tidak boleh tercampur di kertas.
        let _turn = state.printing.lock().await;
        transport::send(self.kind, &self.target, bytes)
            .await
            .map_err(|message| ApiError::Printer(message.into()))
    }
}

async fn load(state: &AppState) -> Option<PrinterConfig> {
    let content = tokio::fs::read(state.printer_file.as_path()).await.ok()?;
    serde_json::from_slice(&content).ok()
}

pub async fn show(_: CurrentUser, State(state): State<AppState>) -> Json<Option<PrinterConfig>> {
    Json(load(&state).await)
}

pub async fn devices(_: Owner) -> Json<Vec<Device>> {
    Json(transport::devices().await)
}

pub async fn save(
    _: Owner,
    State(state): State<AppState>,
    Body(input): Body<PrinterConfig>,
) -> Result<StatusCode, ApiError> {
    let config = input.validate().await?;
    let content =
        serde_json::to_vec_pretty(&config).map_err(|error| ApiError::Internal(error.into()))?;
    let write = async {
        if let Some(folder) = state.printer_file.parent() {
            tokio::fs::create_dir_all(folder).await?;
        }
        tokio::fs::write(state.printer_file.as_path(), content).await
    };
    write
        .await
        .map_err(|error| ApiError::Internal(error.into()))?;
    Ok(StatusCode::NO_CONTENT)
}

/// Kembali memakai dialog cetak browser.
pub async fn remove(_: Owner, State(state): State<AppState>) -> Result<StatusCode, ApiError> {
    match tokio::fs::remove_file(state.printer_file.as_path()).await {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
            Err(ApiError::Internal(error.into()))
        }
        _ => Ok(StatusCode::NO_CONTENT),
    }
}

/// Mencetak halaman tes dengan pengaturan yang belum disimpan.
pub async fn test(
    _: Owner,
    State(state): State<AppState>,
    Body(input): Body<PrinterConfig>,
) -> Result<StatusCode, ApiError> {
    let config = input.validate().await?;
    let page = receipt::test_page(config.width(), config.cut, now_local());
    config.print(&state, page).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn print_sale(
    user: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let config = load(&state)
        .await
        .ok_or(ApiError::conflict("Printer struk belum diatur."))?;
    let sale = sales::load(&state.db, &user, id).await?;
    let bytes = receipt::sale(&sale, config.width(), config.cut);
    config.print(&state, bytes).await?;
    Ok(StatusCode::NO_CONTENT)
}
