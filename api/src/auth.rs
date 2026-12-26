use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};

use axum::{
    Json,
    extract::{FromRequestParts, State},
    http::{StatusCode, request::Parts},
};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::PgPool;

use crate::{AppState, common::Body, error::ApiError, now_local};

const SESSION_COOKIE: &str = "scm_session";
const SESSION_HOURS: i32 = 12;
const BCRYPT_COST: u32 = 12;
const MAX_ATTEMPTS: u32 = 5;
const ATTEMPT_WINDOW: Duration = Duration::from_secs(60);
/// Dipakai saat email tidak terdaftar, supaya lama responsnya tidak membocorkan email yang ada.
const DUMMY_HASH: &str = "$2y$12$bHC9uiKrtBxVniBQUoNwS.4Ev31ByhsSoSsPViB/lwB.64w2yq1Z.";

#[derive(Deserialize)]
pub struct LoginInput {
    email: String,
    password: String,
}

/// Pengguna yang sedang login. Handler yang memakai parameter ini otomatis menolak tamu.
#[derive(Serialize, sqlx::FromRow)]
pub struct CurrentUser {
    pub id: i64,
    name: String,
    email: String,
    role: String,
    is_active: bool,
    /// Izin yang berlaku; pemilik selalu punya semuanya.
    pub can_manage_stock: bool,
    pub can_view_reports: bool,
    pub can_refund: bool,
}

/// Kolom untuk `CurrentUser` dari tabel `users u`.
macro_rules! user_columns {
    () => {
        "u.id, u.name, u.email, u.role, u.is_active,
         u.role = 'pemilik' OR u.can_manage_stock AS can_manage_stock,
         u.role = 'pemilik' OR u.can_view_reports AS can_view_reports,
         u.role = 'pemilik' OR u.can_refund AS can_refund"
    };
}
pub(crate) use user_columns;

impl CurrentUser {
    pub fn is_owner(&self) -> bool {
        self.role == "pemilik"
    }
}

/// Pengguna dengan izin tertentu. Handler yang memakainya menolak pengguna tanpa izin itu.
macro_rules! permission {
    ($name:ident, $allowed:expr) => {
        #[allow(dead_code, reason = "tidak semua handler memerlukan penggunanya")]
        pub struct $name(pub CurrentUser);

        impl FromRequestParts<AppState> for $name {
            type Rejection = ApiError;

            async fn from_request_parts(
                parts: &mut Parts,
                state: &AppState,
            ) -> Result<Self, ApiError> {
                let user = CurrentUser::from_request_parts(parts, state).await?;
                let allowed: fn(&CurrentUser) -> bool = $allowed;
                if allowed(&user) {
                    Ok(Self(user))
                } else {
                    Err(ApiError::NoPermission)
                }
            }
        }
    };
}
permission!(Owner, |user| user.is_owner());
permission!(StockManager, |user| user.can_manage_stock);
permission!(ReportViewer, |user| user.can_view_reports);
permission!(Refunder, |user| user.can_refund);

impl FromRequestParts<AppState> for CurrentUser {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, ApiError> {
        let jar = CookieJar::from_headers(&parts.headers);
        let token = jar.get(SESSION_COOKIE).ok_or(ApiError::Unauthenticated)?;
        sqlx::query_as(concat!(
            "SELECT ",
            user_columns!(),
            " FROM api_sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active",
        ))
        .bind(hash_token(token.value()))
        .fetch_optional(&state.db)
        .await?
        .ok_or(ApiError::Unauthenticated)
    }
}

#[derive(sqlx::FromRow)]
struct Account {
    #[sqlx(flatten)]
    user: CurrentUser,
    password: String,
}

pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    Body(input): Body<LoginInput>,
) -> Result<(CookieJar, Json<CurrentUser>), ApiError> {
    let email = input.email.trim().to_lowercase();
    if !state.login_limiter.allow(&email) {
        return Err(ApiError::TooManyAttempts);
    }

    let found: Option<Account> = sqlx::query_as(concat!(
        "SELECT u.password, ",
        user_columns!(),
        " FROM users u WHERE lower(u.email) = $1",
    ))
    .bind(&email)
    .fetch_optional(&state.db)
    .await?;

    let hash = found
        .as_ref()
        .map_or(DUMMY_HASH, |account| &account.password)
        .to_owned();
    let matches = verify_password(input.password, hash).await?;
    let Some(Account { user, .. }) = found.filter(|_| matches) else {
        return Err(ApiError::InvalidCredentials);
    };
    state.login_limiter.clear(&email);
    if !user.is_active {
        return Err(ApiError::Inactive);
    }

    let token = hex::encode(rand::random::<[u8; 32]>());
    sqlx::query("DELETE FROM api_sessions WHERE expires_at <= now()")
        .execute(&state.db)
        .await?;
    sqlx::query(
        "INSERT INTO api_sessions (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + make_interval(hours => $3))",
    )
    .bind(hash_token(&token))
    .bind(user.id)
    .bind(SESSION_HOURS)
    .execute(&state.db)
    .await?;

    let secure = state.web_origin.starts_with("https://");
    let cookie = Cookie::build((SESSION_COOKIE, token))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(secure);
    Ok((jar.add(cookie), Json(user)))
}

pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(CookieJar, StatusCode), ApiError> {
    if let Some(token) = jar.get(SESSION_COOKIE) {
        sqlx::query("DELETE FROM api_sessions WHERE token_hash = $1")
            .bind(hash_token(token.value()))
            .execute(&state.db)
            .await?;
    }
    let jar = jar.remove(Cookie::build(SESSION_COOKIE).path("/"));
    Ok((jar, StatusCode::NO_CONTENT))
}

pub async fn me(user: CurrentUser) -> Json<CurrentUser> {
    Json(user)
}

#[derive(Deserialize)]
pub struct PasswordInput {
    current_password: String,
    password: String,
}

/// Ganti password sendiri. Session lain milik pengguna ini ikut diakhiri.
pub async fn change_password(
    user: CurrentUser,
    State(state): State<AppState>,
    jar: CookieJar,
    Body(input): Body<PasswordInput>,
) -> Result<StatusCode, ApiError> {
    let hash: String = sqlx::query_scalar("SELECT password FROM users WHERE id = $1")
        .bind(user.id)
        .fetch_one(&state.db)
        .await?;
    if !verify_password(input.current_password, hash).await? {
        return Err(ApiError::invalid("Password saat ini salah."));
    }
    let current = jar
        .get(SESSION_COOKIE)
        .map(|token| hash_token(token.value()));
    set_password(&state.db, user.id, input.password, current.as_deref()).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub(crate) async fn set_password(
    db: &PgPool,
    user_id: i64,
    password: String,
    keep_session: Option<&str>,
) -> Result<(), ApiError> {
    let hash = hash_password(password).await?;
    let mut tx = db.begin().await?;
    sqlx::query("UPDATE users SET password = $2, updated_at = $3 WHERE id = $1")
        .bind(user_id)
        .bind(hash)
        .bind(now_local())
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM api_sessions WHERE user_id = $1 AND token_hash IS DISTINCT FROM $2")
        .bind(user_id)
        .bind(keep_session)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

async fn verify_password(password: String, hash: String) -> Result<bool, ApiError> {
    tokio::task::spawn_blocking(move || bcrypt::verify(password, &hash))
        .await
        .map_err(|error| ApiError::Internal(error.into()))?
        .map_err(|error| ApiError::Internal(error.into()))
}

/// Memakai format `$2y$` agar password yang sama tetap bisa dibaca Laravel.
pub(crate) async fn hash_password(password: String) -> Result<String, ApiError> {
    if password.chars().count() < 8 || password.len() > 72 {
        return Err(ApiError::invalid("Password harus 8 sampai 72 karakter."));
    }
    let parts =
        tokio::task::spawn_blocking(move || bcrypt::hash_with_result(password, BCRYPT_COST))
            .await
            .map_err(|error| ApiError::Internal(error.into()))?
            .map_err(|error| ApiError::Internal(error.into()))?;
    Ok(parts.format_for_version(bcrypt::Version::TwoY))
}

/// Database hanya menyimpan hash, sehingga isi tabel tidak bisa dipakai untuk login.
fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token))
}

#[derive(Default)]
pub struct LoginLimiter(Mutex<HashMap<String, (u32, Instant)>>);

impl LoginLimiter {
    fn allow(&self, email: &str) -> bool {
        let mut attempts = self
            .0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        attempts.retain(|_, (_, since)| since.elapsed() < ATTEMPT_WINDOW);
        let (count, _) = attempts
            .entry(email.to_owned())
            .or_insert((0, Instant::now()));
        *count += 1;
        *count <= MAX_ATTEMPTS
    }

    fn clear(&self, email: &str) {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .remove(email);
    }
}
