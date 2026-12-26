mod auth;
mod backup;
mod catalog;
mod common;
mod error;
mod invoice;
mod people;
mod printer;
mod purchases;
mod quick;
mod receipt;
mod reports;
mod returns;
mod sales;
mod transport;

use std::{path::PathBuf, sync::Arc};

use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Request, State},
    http::{HeaderMap, Method, header},
    middleware::{self, Next},
    response::Response,
    routing::{get, post, put},
};
use chrono::{FixedOffset, NaiveDateTime, Utc};
use error::ApiError;
use sqlx::PgPool;

#[derive(Clone)]
pub struct AppState {
    db: PgPool,
    web_origin: Arc<str>,
    upload_dir: Arc<PathBuf>,
    backup_dir: Arc<PathBuf>,
    printer_file: Arc<PathBuf>,
    printing: Arc<tokio::sync::Mutex<()>>,
    login_limiter: Arc<auth::LoginLimiter>,
}

impl AppState {
    pub fn new(
        db: PgPool,
        web_origin: String,
        upload_dir: PathBuf,
        backup_dir: PathBuf,
        printer_file: PathBuf,
    ) -> Self {
        Self {
            db,
            web_origin: web_origin.into(),
            upload_dir: upload_dir.into(),
            backup_dir: backup_dir.into(),
            printer_file: printer_file.into(),
            printing: Arc::default(),
            login_limiter: Arc::default(),
        }
    }
}

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/login", post(auth::login))
        .route("/api/logout", post(auth::logout))
        .route("/api/me", get(auth::me))
        .route("/api/me/password", put(auth::change_password))
        .route(
            "/api/users",
            get(people::list_users).post(people::create_user),
        )
        .route("/api/users/{id}", put(people::update_user))
        .route("/api/users/{id}/password", put(people::reset_user_password))
        .route("/api/backup", get(backup::status))
        .route("/api/catalog", get(catalog::catalog))
        .route("/api/categories", get(catalog::list_categories))
        .route(
            "/api/products",
            get(catalog::list_products).post(catalog::create_product),
        )
        .route("/api/products/quick", post(quick::create))
        .route(
            "/api/products/{id}",
            get(catalog::show_product)
                .put(catalog::update_product)
                .delete(catalog::delete_product),
        )
        .route("/api/products/{id}/stock", post(catalog::adjust_stock))
        .route("/api/products/{id}/barcodes", post(catalog::add_barcodes))
        .route(
            "/api/products/{id}/image",
            put(catalog::upload_image)
                .delete(catalog::delete_image)
                .layer(DefaultBodyLimit::max(catalog::MAX_IMAGE_BYTES + 1)),
        )
        .route("/api/images/{*path}", get(catalog::show_image))
        .route(
            "/api/services",
            get(catalog::list_services).post(catalog::create_service),
        )
        .route(
            "/api/services/{id}",
            put(catalog::update_service).delete(catalog::delete_service),
        )
        .route(
            "/api/customers",
            get(people::list_customers).post(people::create_customer),
        )
        .route(
            "/api/customers/{id}",
            get(people::show_customer)
                .put(people::update_customer)
                .delete(people::delete_customer),
        )
        .route("/api/customers/{id}/vehicles", post(people::create_vehicle))
        .route(
            "/api/vehicles/{id}",
            put(people::update_vehicle).delete(people::delete_vehicle),
        )
        .route(
            "/api/suppliers",
            get(people::list_suppliers).post(people::create_supplier),
        )
        .route(
            "/api/suppliers/{id}",
            put(people::update_supplier).delete(people::delete_supplier),
        )
        .route(
            "/api/purchases",
            get(purchases::list).post(purchases::create),
        )
        .route("/api/purchases/{id}", get(purchases::show))
        .route("/api/sales", get(returns::list).post(sales::checkout))
        .route("/api/sales/{id}", get(sales::show))
        .route("/api/sales/{id}/print", post(printer::print_sale))
        .route("/api/sales/{id}/cancel", post(returns::cancel))
        .route("/api/sales/{id}/returns", post(returns::create))
        .route(
            "/api/printer",
            get(printer::show)
                .put(printer::save)
                .delete(printer::remove),
        )
        .route("/api/printer/devices", get(printer::devices))
        .route("/api/printer/test", post(printer::test))
        .route("/api/dashboard", get(reports::dashboard))
        .route("/api/reports/sales", get(reports::sales))
        .route("/api/reports/profit-loss", get(reports::profit_loss))
        .route("/api/reports/stock", get(reports::stock))
        .route("/api/reports/cashflow", get(reports::cashflow))
        .layer(middleware::from_fn_with_state(state.clone(), check_origin))
        .with_state(state)
}

async fn health(State(state): State<AppState>) -> Result<Json<&'static str>, ApiError> {
    sqlx::query("SELECT 1").execute(&state.db).await?;
    Ok(Json("ok"))
}

/// Perlindungan CSRF: operasi tulis dari situs lain ditolak.
async fn check_origin(
    State(state): State<AppState>,
    request: Request,
    next: Next,
) -> Result<Response, ApiError> {
    let is_read = matches!(
        *request.method(),
        Method::GET | Method::HEAD | Method::OPTIONS
    );
    if !is_read && !is_same_site(request.headers(), &state.web_origin) {
        return Err(ApiError::Forbidden);
    }
    Ok(next.run(request).await)
}

/// API hanya bisa dicapai lewat Next.js, yang mengisi `X-Forwarded-Host` dengan alamat yang dibuka
/// pengguna. Karena itu tablet yang memakai alamat IP toko juga dikenali.
fn is_same_site(headers: &HeaderMap, web_origin: &str) -> bool {
    let Some(origin) = headers
        .get(header::ORIGIN)
        .map(|value| value.to_str().unwrap_or("null"))
    else {
        return true;
    };
    let host = headers
        .get("x-forwarded-host")
        .and_then(|value| value.to_str().ok());
    let origin_host = origin.split_once("://").map(|(_, host)| host);
    origin == web_origin || (host.is_some() && origin_host == host)
}

/// Mengganti password dari komputer server, untuk pengguna yang lupa passwordnya.
pub async fn reset_password(db: &PgPool, email: &str, password: String) -> Result<(), String> {
    let id: Option<i64> = sqlx::query_scalar("SELECT id FROM users WHERE lower(email) = lower($1)")
        .bind(email.trim())
        .fetch_optional(db)
        .await
        .map_err(|error| error.to_string())?;
    let id = id.ok_or("Email tidak terdaftar.")?;
    auth::set_password(db, id, password, None)
        .await
        .map_err(ApiError::message)
}

/// Waktu toko (WIB). Kolom `timestamp` dari Laravel disimpan dalam waktu ini tanpa zona.
fn now_local() -> NaiveDateTime {
    let wib = FixedOffset::east_opt(7 * 3600).expect("offset WIB valid");
    Utc::now().with_timezone(&wib).naive_local()
}
