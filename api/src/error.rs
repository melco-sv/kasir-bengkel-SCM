use std::borrow::Cow;

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

pub enum ApiError {
    Unauthenticated,
    InvalidCredentials,
    TooManyAttempts,
    Forbidden,
    NoPermission,
    Inactive,
    NotFound,
    Invalid(Cow<'static, str>),
    Conflict(Cow<'static, str>),
    /// Printer struk mati, macet, atau tidak ditemukan.
    Printer(Cow<'static, str>),
    Internal(Box<dyn std::error::Error + Send + Sync>),
}

impl ApiError {
    fn parts(self) -> (StatusCode, Cow<'static, str>) {
        match self {
            Self::Unauthenticated => (
                StatusCode::UNAUTHORIZED,
                "Silakan login terlebih dahulu.".into(),
            ),
            Self::InvalidCredentials => (
                StatusCode::UNAUTHORIZED,
                "Email atau password salah.".into(),
            ),
            Self::TooManyAttempts => (
                StatusCode::TOO_MANY_REQUESTS,
                "Terlalu banyak percobaan login. Coba lagi dalam satu menit.".into(),
            ),
            Self::Forbidden => (StatusCode::FORBIDDEN, "Permintaan ditolak.".into()),
            Self::NoPermission => (
                StatusCode::FORBIDDEN,
                "Akun Anda tidak punya izin untuk ini. Hubungi pemilik toko.".into(),
            ),
            Self::Inactive => (
                StatusCode::FORBIDDEN,
                "Akun ini dinonaktifkan. Hubungi pemilik toko.".into(),
            ),
            Self::NotFound => (StatusCode::NOT_FOUND, "Data tidak ditemukan.".into()),
            Self::Conflict(message) => (StatusCode::CONFLICT, message),
            Self::Invalid(message) => (StatusCode::UNPROCESSABLE_ENTITY, message),
            Self::Printer(message) => (StatusCode::SERVICE_UNAVAILABLE, message),
            Self::Internal(error) => {
                tracing::error!(%error, "kesalahan internal");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Terjadi kesalahan pada server.".into(),
                )
            }
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, message) = self.parts();
        (status, Json(json!({ "message": message }))).into_response()
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        Self::Internal(error.into())
    }
}

impl ApiError {
    /// Pesan untuk pengguna; rincian kesalahan internal hanya masuk log.
    pub fn message(self) -> String {
        self.parts().1.into_owned()
    }

    pub fn invalid(message: impl Into<Cow<'static, str>>) -> Self {
        Self::Invalid(message.into())
    }

    pub fn conflict(message: impl Into<Cow<'static, str>>) -> Self {
        Self::Conflict(message.into())
    }

    /// Ubah pelanggaran kolom unik menjadi pesan yang bisa dipahami pengguna.
    pub fn unique(message: &'static str) -> impl FnOnce(sqlx::Error) -> Self {
        move |error| match error.as_database_error() {
            Some(db) if db.is_unique_violation() => Self::conflict(message),
            _ => error.into(),
        }
    }
}
