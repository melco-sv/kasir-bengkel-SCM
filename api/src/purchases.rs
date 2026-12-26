//! Pembelian stok. Setiap baris pembelian menjadi satu batch FIFO.

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDate;
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use crate::{
    AppState,
    auth::StockManager,
    common::{
        Body, Created, PAGE_SIZE, Page, like_pattern, max_money, money, optional, page_number,
        quantity,
    },
    error::ApiError,
    invoice, now_local,
    reports::parse_date,
};

#[derive(Deserialize)]
pub struct PurchaseFilter {
    search: Option<String>,
    supplier_id: Option<i64>,
    page: Option<i64>,
}

#[derive(Serialize, FromRow)]
pub struct PurchaseRow {
    id: i64,
    invoice_number: String,
    date: NaiveDate,
    supplier: String,
    user: String,
    total: Decimal,
    notes: Option<String>,
}

#[derive(Serialize, FromRow)]
struct PurchaseItem {
    id: i64,
    product: String,
    code: String,
    unit: String,
    quantity: i32,
    purchase_price: Decimal,
    subtotal: Decimal,
}

#[derive(Serialize)]
pub struct PurchaseDetail {
    #[serde(flatten)]
    purchase: PurchaseRow,
    items: Vec<PurchaseItem>,
}

pub async fn list(
    _: StockManager,
    State(state): State<AppState>,
    Query(filter): Query<PurchaseFilter>,
) -> Result<Json<Page<PurchaseRow>>, ApiError> {
    let pattern = like_pattern(filter.search.as_deref());
    let page = page_number(filter.page);
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM purchases
         WHERE deleted_at IS NULL AND invoice_number ILIKE $1 AND ($2::bigint IS NULL OR supplier_id = $2)",
    )
    .bind(&pattern)
    .bind(filter.supplier_id)
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT p.id, p.invoice_number, p.date, s.name AS supplier, u.name AS \"user\", p.total, p.notes
         FROM purchases p JOIN suppliers s ON s.id = p.supplier_id JOIN users u ON u.id = p.user_id
         WHERE p.deleted_at IS NULL AND p.invoice_number ILIKE $1
           AND ($2::bigint IS NULL OR p.supplier_id = $2)
         ORDER BY p.date DESC, p.id DESC LIMIT $3 OFFSET $4",
    )
    .bind(&pattern)
    .bind(filter.supplier_id)
    .bind(PAGE_SIZE)
    .bind((page - 1) * PAGE_SIZE)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(Page {
        items,
        page,
        per_page: PAGE_SIZE,
        total,
    }))
}

pub async fn show(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<PurchaseDetail>, ApiError> {
    let purchase = sqlx::query_as(
        "SELECT p.id, p.invoice_number, p.date, s.name AS supplier, u.name AS \"user\", p.total, p.notes
         FROM purchases p JOIN suppliers s ON s.id = p.supplier_id JOIN users u ON u.id = p.user_id
         WHERE p.id = $1 AND p.deleted_at IS NULL",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(ApiError::NotFound)?;
    let items = sqlx::query_as(
        "SELECT i.id, p.name AS product, p.code, p.unit, i.quantity, i.purchase_price, i.subtotal
         FROM purchase_items i JOIN products p ON p.id = i.product_id
         WHERE i.purchase_id = $1 ORDER BY i.id",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(PurchaseDetail { purchase, items }))
}

#[derive(Deserialize)]
pub struct PurchaseInput {
    /// Kosong berarti nomor dibuat otomatis.
    invoice_number: Option<String>,
    date: String,
    supplier_id: i64,
    notes: Option<String>,
    items: Vec<PurchaseItemInput>,
}

#[derive(Deserialize)]
pub struct PurchaseItemInput {
    product_id: i64,
    quantity: i32,
    purchase_price: Decimal,
}

pub async fn create(
    StockManager(user): StockManager,
    State(state): State<AppState>,
    Body(input): Body<PurchaseInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let date = parse_date(&input.date)?;
    let notes = optional(&input.notes, 500, "Catatan")?;
    if input.items.is_empty() {
        return Err(ApiError::invalid("Minimal satu barang harus ditambahkan."));
    }
    let mut total = Decimal::ZERO;
    for item in &input.items {
        quantity(item.quantity, 1, "Jumlah barang")?;
        total += money(item.purchase_price, "Harga beli")? * Decimal::from(item.quantity);
    }
    if total > max_money() {
        return Err(ApiError::invalid("Total pembelian terlalu besar."));
    }

    let now = now_local();
    let mut tx = state.db.begin().await?;
    let supplier_exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM suppliers WHERE id = $1 AND deleted_at IS NULL)",
    )
    .bind(input.supplier_id)
    .fetch_one(&mut *tx)
    .await?;
    if !supplier_exists {
        return Err(ApiError::invalid("Supplier tidak valid."));
    }

    // Kunci dengan urutan id yang sama seperti kasir agar tidak saling menunggu.
    let ids: Vec<i64> = input.items.iter().map(|item| item.product_id).collect();
    let locked: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM products WHERE id = ANY($1) AND deleted_at IS NULL ORDER BY id FOR UPDATE",
    )
    .bind(&ids)
    .fetch_all(&mut *tx)
    .await?;
    if ids.iter().any(|id| !locked.contains(id)) {
        return Err(ApiError::invalid("Salah satu produk tidak ditemukan."));
    }

    let invoice_number = match optional(&input.invoice_number, 255, "Nomor invoice")? {
        Some(number) => number,
        None => invoice::next_purchase(&mut tx, now.date()).await?,
    };
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO purchases (invoice_number, date, supplier_id, total, notes, status, user_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'confirmed', $6, $7, $7) RETURNING id",
    )
    .bind(invoice_number)
    .bind(date)
    .bind(input.supplier_id)
    .bind(total)
    .bind(notes)
    .bind(user.id)
    .bind(now)
    .fetch_one(&mut *tx)
    .await
    .map_err(ApiError::unique("Nomor invoice sudah digunakan."))?;

    for item in &input.items {
        let item_id: i64 = sqlx::query_scalar(
            "INSERT INTO purchase_items (purchase_id, product_id, quantity, purchase_price, subtotal, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $6) RETURNING id",
        )
        .bind(id)
        .bind(item.product_id)
        .bind(item.quantity)
        .bind(item.purchase_price)
        .bind(item.purchase_price * Decimal::from(item.quantity))
        .bind(now)
        .fetch_one(&mut *tx)
        .await?;
        sqlx::query(
            "INSERT INTO product_batches (product_id, purchase_item_id, initial_quantity, remaining_quantity,
                                          purchase_price, batch_date, created_at, updated_at)
             VALUES ($1, $2, $3, $3, $4, $5, $6, $6)",
        )
        .bind(item.product_id)
        .bind(item_id)
        .bind(item.quantity)
        .bind(item.purchase_price)
        .bind(date)
        .bind(now)
        .execute(&mut *tx)
        .await?;
        sqlx::query(
            "UPDATE products SET stock = stock + $2, purchase_price = $3, updated_at = $4 WHERE id = $1",
        )
        .bind(item.product_id)
        .bind(item.quantity)
        .bind(item.purchase_price)
        .bind(now)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}
