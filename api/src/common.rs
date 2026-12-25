use axum::{
    Json,
    extract::{FromRequest, Request},
};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize, de::DeserializeOwned};

use crate::error::ApiError;

pub const PAGE_SIZE: i64 = 15;
pub const MAX_QUANTITY: i32 = 1_000_000;

#[derive(Serialize)]
pub struct Page<T> {
    pub items: Vec<T>,
    pub page: i64,
    pub per_page: i64,
    pub total: i64,
}

#[derive(Serialize)]
pub struct Created {
    pub id: i64,
}

#[derive(Deserialize)]
pub struct ListQuery {
    search: Option<String>,
    page: Option<i64>,
}

impl ListQuery {
    pub fn pattern(&self) -> String {
        like_pattern(self.search.as_deref())
    }

    pub fn page(&self) -> i64 {
        page_number(self.page)
    }

    pub fn offset(&self) -> i64 {
        (self.page() - 1) * PAGE_SIZE
    }

    pub fn wrap<T>(&self, items: Vec<T>, total: i64) -> Page<T> {
        Page {
            items,
            page: self.page(),
            per_page: PAGE_SIZE,
            total,
        }
    }
}

pub fn page_number(page: Option<i64>) -> i64 {
    page.unwrap_or(1).clamp(1, 1_000_000)
}

/// Pola ILIKE; karakter khusus dari pengguna dicari apa adanya.
pub fn like_pattern(search: Option<&str>) -> String {
    let text = search.unwrap_or_default().trim();
    let escaped = text
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    format!("%{escaped}%")
}

/// Isi JSON dari permintaan, dengan pesan error yang seragam.
pub struct Body<T>(pub T);

impl<S: Send + Sync, T: DeserializeOwned> FromRequest<S> for Body<T> {
    type Rejection = ApiError;

    async fn from_request(request: Request, state: &S) -> Result<Self, ApiError> {
        match Json::<T>::from_request(request, state).await {
            Ok(Json(value)) => Ok(Self(value)),
            Err(rejection) => {
                tracing::debug!(%rejection, "isi permintaan ditolak");
                Err(ApiError::invalid(
                    "Data yang dikirim tidak lengkap atau tidak valid.",
                ))
            }
        }
    }
}

pub fn required(value: &str, max: usize, label: &str) -> Result<String, ApiError> {
    let value = value.trim();
    if value.is_empty() {
        return Err(ApiError::invalid(format!("{label} wajib diisi.")));
    }
    check_length(value, max, label)?;
    Ok(value.to_owned())
}

pub fn optional(
    value: &Option<String>,
    max: usize,
    label: &str,
) -> Result<Option<String>, ApiError> {
    match value.as_deref().map(str::trim) {
        None | Some("") => Ok(None),
        Some(value) => {
            check_length(value, max, label)?;
            Ok(Some(value.to_owned()))
        }
    }
}

fn check_length(value: &str, max: usize, label: &str) -> Result<(), ApiError> {
    if value.chars().count() > max {
        return Err(ApiError::invalid(format!(
            "{label} maksimal {max} karakter."
        )));
    }
    Ok(())
}

/// Batas kolom NUMERIC(15,2).
pub fn max_money() -> Decimal {
    Decimal::new(999_999_999_999_999, 2)
}

pub fn money(value: Decimal, label: &str) -> Result<Decimal, ApiError> {
    if value.is_sign_negative() && !value.is_zero() {
        return Err(ApiError::invalid(format!("{label} tidak boleh negatif.")));
    }
    if value > max_money() || value.normalize().scale() > 2 {
        return Err(ApiError::invalid(format!("{label} tidak valid.")));
    }
    Ok(value)
}

pub fn quantity(value: i32, minimum: i32, label: &str) -> Result<i32, ApiError> {
    if !(minimum..=MAX_QUANTITY).contains(&value) {
        return Err(ApiError::invalid(format!(
            "{label} harus antara {minimum} dan {MAX_QUANTITY}."
        )));
    }
    Ok(value)
}
