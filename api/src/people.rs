//! Pelanggan, kendaraan, supplier, dan pengguna aplikasi.

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{Datelike, NaiveDateTime};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use crate::{
    AppState,
    auth::{CurrentUser, hash_password},
    common::{Body, Created, ListQuery, PAGE_SIZE, Page, optional, required},
    error::ApiError,
    now_local,
};

// ---------------------------------------------------------------- Pelanggan

#[derive(Serialize, FromRow)]
pub struct CustomerRow {
    id: i64,
    name: String,
    phone: Option<String>,
    address: Option<String>,
    vehicles: i64,
    sales: i64,
}

#[derive(Deserialize)]
pub struct CustomerInput {
    name: String,
    phone: Option<String>,
    address: Option<String>,
}

#[derive(Serialize, FromRow)]
pub struct Vehicle {
    id: i64,
    plate_number: String,
    brand: String,
    model: String,
    year: Option<i32>,
    color: Option<String>,
    notes: Option<String>,
}

#[derive(Serialize, FromRow)]
struct CustomerSale {
    id: i64,
    invoice_number: String,
    date: NaiveDateTime,
    total: Decimal,
    status: String,
}

#[derive(Serialize)]
pub struct CustomerDetail {
    #[serde(flatten)]
    customer: CustomerRow,
    vehicle_list: Vec<Vehicle>,
    recent_sales: Vec<CustomerSale>,
}

pub async fn list_customers(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<Page<CustomerRow>>, ApiError> {
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM customers WHERE deleted_at IS NULL AND (name ILIKE $1 OR coalesce(phone, '') ILIKE $1)",
    )
    .bind(query.pattern())
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT c.id, c.name, c.phone, c.address,
                (SELECT count(*) FROM vehicles v WHERE v.customer_id = c.id AND v.deleted_at IS NULL) AS vehicles,
                (SELECT count(*) FROM sales s WHERE s.customer_id = c.id AND s.deleted_at IS NULL) AS sales
         FROM customers c
         WHERE c.deleted_at IS NULL AND (c.name ILIKE $1 OR coalesce(c.phone, '') ILIKE $1)
         ORDER BY c.created_at DESC NULLS LAST, c.id DESC LIMIT $2 OFFSET $3",
    )
    .bind(query.pattern())
    .bind(PAGE_SIZE)
    .bind(query.offset())
    .fetch_all(&state.db)
    .await?;
    Ok(Json(query.wrap(items, total)))
}

pub async fn show_customer(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<CustomerDetail>, ApiError> {
    let customer = sqlx::query_as(
        "SELECT c.id, c.name, c.phone, c.address,
                (SELECT count(*) FROM vehicles v WHERE v.customer_id = c.id AND v.deleted_at IS NULL) AS vehicles,
                (SELECT count(*) FROM sales s WHERE s.customer_id = c.id AND s.deleted_at IS NULL) AS sales
         FROM customers c WHERE c.id = $1 AND c.deleted_at IS NULL",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(ApiError::NotFound)?;
    let vehicle_list = sqlx::query_as(
        "SELECT id, plate_number, brand, model, year, color, notes FROM vehicles
         WHERE customer_id = $1 AND deleted_at IS NULL ORDER BY plate_number",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;
    let recent_sales = sqlx::query_as(
        "SELECT id, invoice_number, date, total, status FROM sales
         WHERE customer_id = $1 AND deleted_at IS NULL ORDER BY date DESC, id DESC LIMIT 10",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(CustomerDetail {
        customer,
        vehicle_list,
        recent_sales,
    }))
}

impl CustomerInput {
    fn validate(self) -> Result<Self, ApiError> {
        Ok(Self {
            name: required(&self.name, 255, "Nama")?,
            phone: optional(&self.phone, 20, "Telepon")?,
            address: optional(&self.address, 500, "Alamat")?,
        })
    }
}

pub async fn create_customer(
    _: CurrentUser,
    State(state): State<AppState>,
    Body(input): Body<CustomerInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let input = input.validate()?;
    let id = sqlx::query_scalar(
        "INSERT INTO customers (name, phone, address, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4) RETURNING id",
    )
    .bind(input.name)
    .bind(input.phone)
    .bind(input.address)
    .bind(now_local())
    .fetch_one(&state.db)
    .await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

pub async fn update_customer(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<CustomerInput>,
) -> Result<StatusCode, ApiError> {
    let input = input.validate()?;
    let result = sqlx::query(
        "UPDATE customers SET name = $2, phone = $3, address = $4, updated_at = $5
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(input.name)
    .bind(input.phone)
    .bind(input.address)
    .bind(now_local())
    .execute(&state.db)
    .await?;
    changed(result.rows_affected())
}

pub async fn delete_customer(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let result =
        sqlx::query("UPDATE customers SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL")
            .bind(id)
            .bind(now_local())
            .execute(&state.db)
            .await?;
    changed(result.rows_affected())
}

pub(crate) fn changed(rows: u64) -> Result<StatusCode, ApiError> {
    if rows == 0 {
        Err(ApiError::NotFound)
    } else {
        Ok(StatusCode::NO_CONTENT)
    }
}

// ---------------------------------------------------------------- Kendaraan

const PLATE_TAKEN: &str = "Plat nomor sudah terdaftar, mungkin pada kendaraan yang sudah dihapus.";

#[derive(Deserialize)]
pub struct VehicleInput {
    plate_number: String,
    brand: String,
    model: String,
    year: Option<i32>,
    color: Option<String>,
    notes: Option<String>,
}

impl VehicleInput {
    fn validate(self) -> Result<Self, ApiError> {
        if self
            .year
            .is_some_and(|year| !(1900..=now_local().year() + 1).contains(&year))
        {
            return Err(ApiError::invalid("Tahun kendaraan tidak valid."));
        }
        Ok(Self {
            plate_number: required(&self.plate_number, 20, "Plat nomor")?.to_uppercase(),
            brand: required(&self.brand, 100, "Merek")?,
            model: required(&self.model, 100, "Model")?,
            year: self.year,
            color: optional(&self.color, 50, "Warna")?,
            notes: optional(&self.notes, 500, "Catatan")?,
        })
    }
}

pub async fn create_vehicle(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(customer_id): Path<i64>,
    Body(input): Body<VehicleInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let input = input.validate()?;
    let id = sqlx::query_scalar(
        "INSERT INTO vehicles (customer_id, plate_number, brand, model, year, color, notes, created_at, updated_at)
         SELECT c.id, $2, $3, $4, $5, $6, $7, $8, $8 FROM customers c WHERE c.id = $1 AND c.deleted_at IS NULL
         RETURNING id",
    )
    .bind(customer_id)
    .bind(input.plate_number)
    .bind(input.brand)
    .bind(input.model)
    .bind(input.year)
    .bind(input.color)
    .bind(input.notes)
    .bind(now_local())
    .fetch_optional(&state.db)
    .await
    .map_err(ApiError::unique(PLATE_TAKEN))?
    .ok_or(ApiError::NotFound)?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

pub async fn update_vehicle(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<VehicleInput>,
) -> Result<StatusCode, ApiError> {
    let input = input.validate()?;
    let result = sqlx::query(
        "UPDATE vehicles SET plate_number = $2, brand = $3, model = $4, year = $5, color = $6,
                notes = $7, updated_at = $8
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(input.plate_number)
    .bind(input.brand)
    .bind(input.model)
    .bind(input.year)
    .bind(input.color)
    .bind(input.notes)
    .bind(now_local())
    .execute(&state.db)
    .await
    .map_err(ApiError::unique(PLATE_TAKEN))?;
    changed(result.rows_affected())
}

pub async fn delete_vehicle(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let result =
        sqlx::query("UPDATE vehicles SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL")
            .bind(id)
            .bind(now_local())
            .execute(&state.db)
            .await?;
    changed(result.rows_affected())
}

// ---------------------------------------------------------------- Supplier

#[derive(Serialize, FromRow)]
pub struct SupplierRow {
    id: i64,
    name: String,
    phone: Option<String>,
    address: Option<String>,
    email: Option<String>,
    notes: Option<String>,
    purchases: i64,
}

#[derive(Deserialize)]
pub struct SupplierInput {
    name: String,
    phone: Option<String>,
    address: Option<String>,
    email: Option<String>,
    notes: Option<String>,
}

impl SupplierInput {
    fn validate(self) -> Result<Self, ApiError> {
        let email = optional(&self.email, 255, "Email")?;
        if email.as_deref().is_some_and(|email| !is_email(email)) {
            return Err(ApiError::invalid("Email tidak valid."));
        }
        Ok(Self {
            name: required(&self.name, 255, "Nama")?,
            phone: optional(&self.phone, 20, "Telepon")?,
            address: optional(&self.address, 500, "Alamat")?,
            email,
            notes: optional(&self.notes, 500, "Catatan")?,
        })
    }
}

fn is_email(value: &str) -> bool {
    value.split_once('@').is_some_and(|(name, domain)| {
        !name.is_empty() && domain.contains('.') && !domain.contains('@') && !value.contains(' ')
    })
}

pub async fn list_suppliers(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<Page<SupplierRow>>, ApiError> {
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM suppliers WHERE deleted_at IS NULL AND name ILIKE $1",
    )
    .bind(query.pattern())
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT s.id, s.name, s.phone, s.address, s.email, s.notes,
                (SELECT count(*) FROM purchases p WHERE p.supplier_id = s.id AND p.deleted_at IS NULL) AS purchases
         FROM suppliers s WHERE s.deleted_at IS NULL AND s.name ILIKE $1
         ORDER BY s.created_at DESC NULLS LAST, s.id DESC LIMIT $2 OFFSET $3",
    )
    .bind(query.pattern())
    .bind(PAGE_SIZE)
    .bind(query.offset())
    .fetch_all(&state.db)
    .await?;
    Ok(Json(query.wrap(items, total)))
}

pub async fn create_supplier(
    _: CurrentUser,
    State(state): State<AppState>,
    Body(input): Body<SupplierInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let input = input.validate()?;
    let id = sqlx::query_scalar(
        "INSERT INTO suppliers (name, phone, address, email, notes, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $6) RETURNING id",
    )
    .bind(input.name)
    .bind(input.phone)
    .bind(input.address)
    .bind(input.email)
    .bind(input.notes)
    .bind(now_local())
    .fetch_one(&state.db)
    .await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

pub async fn update_supplier(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<SupplierInput>,
) -> Result<StatusCode, ApiError> {
    let input = input.validate()?;
    let result = sqlx::query(
        "UPDATE suppliers SET name = $2, phone = $3, address = $4, email = $5, notes = $6, updated_at = $7
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(input.name)
    .bind(input.phone)
    .bind(input.address)
    .bind(input.email)
    .bind(input.notes)
    .bind(now_local())
    .execute(&state.db)
    .await?;
    changed(result.rows_affected())
}

pub async fn delete_supplier(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let result =
        sqlx::query("UPDATE suppliers SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL")
            .bind(id)
            .bind(now_local())
            .execute(&state.db)
            .await?;
    changed(result.rows_affected())
}

// ---------------------------------------------------------------- Pengguna

#[derive(Deserialize)]
pub struct UserInput {
    name: String,
    email: String,
    password: String,
}

pub async fn list_users(
    _: CurrentUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<CurrentUser>>, ApiError> {
    let users = sqlx::query_as("SELECT id, name, email FROM users ORDER BY name, id")
        .fetch_all(&state.db)
        .await?;
    Ok(Json(users))
}

/// Pengguna baru hanya bisa dibuat oleh orang yang sudah login.
pub async fn create_user(
    _: CurrentUser,
    State(state): State<AppState>,
    Body(input): Body<UserInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let name = required(&input.name, 255, "Nama")?;
    let email = required(&input.email, 255, "Email")?.to_lowercase();
    if !is_email(&email) {
        return Err(ApiError::invalid("Email tidak valid."));
    }
    let taken: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM users WHERE lower(email) = $1)")
            .bind(&email)
            .fetch_one(&state.db)
            .await?;
    if taken {
        return Err(ApiError::conflict("Email sudah terdaftar."));
    }
    let password = hash_password(input.password).await?;
    let id = sqlx::query_scalar(
        "INSERT INTO users (name, email, password, email_verified_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4, $4) RETURNING id",
    )
    .bind(name)
    .bind(email)
    .bind(password)
    .bind(now_local())
    .fetch_one(&state.db)
    .await
    .map_err(ApiError::unique("Email sudah terdaftar."))?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}
