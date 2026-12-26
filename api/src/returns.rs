//! Riwayat transaksi, pembatalan, dan retur.
//!
//! Batal hanya untuk hari yang sama dan mengeluarkan transaksi dari laporan. Retur boleh kapan saja
//! dan mengurangi angka pada tanggal retur, sehingga laporan bulan lalu tidak pernah berubah.

use std::collections::{HashMap, HashSet};

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use rust_decimal::{Decimal, RoundingStrategy};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection};
use uuid::Uuid;

use crate::{
    AppState,
    auth::{CurrentUser, Refunder},
    common::{Body, ListQuery, PAGE_SIZE, Page, quantity, required},
    error::ApiError,
    now_local,
};

const INCOMPLETE_BATCHES: &str =
    "Catatan stok transaksi ini tidak lengkap, jadi tidak bisa dibatalkan atau diretur.";

// ---------------------------------------------------------------- Riwayat

#[derive(Serialize, FromRow)]
pub struct SaleRow {
    id: i64,
    invoice_number: String,
    date: NaiveDateTime,
    customer: Option<String>,
    vehicle: Option<String>,
    cashier: String,
    payment_method: String,
    total: Decimal,
    status: String,
    refunded: Decimal,
}

pub async fn list(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<Page<SaleRow>>, ApiError> {
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM sales s
         LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN vehicles v ON v.id = s.vehicle_id
         WHERE s.deleted_at IS NULL
           AND (s.invoice_number ILIKE $1 OR coalesce(c.name, '') ILIKE $1 OR coalesce(v.plate_number, '') ILIKE $1)",
    )
    .bind(query.pattern())
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT s.id, s.invoice_number, s.date, c.name AS customer, v.plate_number AS vehicle, u.name AS cashier,
                s.payment_method, s.total, s.status,
                (SELECT coalesce(sum(r.total), 0) FROM sale_returns r WHERE r.sale_id = s.id) AS refunded
         FROM sales s JOIN users u ON u.id = s.user_id
         LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN vehicles v ON v.id = s.vehicle_id
         WHERE s.deleted_at IS NULL
           AND (s.invoice_number ILIKE $1 OR coalesce(c.name, '') ILIKE $1 OR coalesce(v.plate_number, '') ILIKE $1)
         ORDER BY s.date DESC, s.id DESC LIMIT $2 OFFSET $3",
    )
    .bind(query.pattern())
    .bind(PAGE_SIZE)
    .bind(query.offset())
    .fetch_all(&state.db)
    .await?;
    Ok(Json(query.wrap(items, total)))
}

// ---------------------------------------------------------------- Penjualan yang dikoreksi

#[derive(FromRow)]
struct LockedSale {
    date: NaiveDateTime,
    subtotal: Decimal,
    discount_amount: Decimal,
    tax_amount: Decimal,
}

/// Mengunci penjualan, sehingga pembatalan dan retur transaksi yang sama berjalan bergantian.
async fn lock_sale(tx: &mut PgConnection, id: i64) -> Result<LockedSale, ApiError> {
    let row: Option<(String,)> =
        sqlx::query_as("SELECT status FROM sales WHERE id = $1 AND deleted_at IS NULL FOR UPDATE")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    let (status,) = row.ok_or(ApiError::NotFound)?;
    if status != "completed" {
        return Err(ApiError::conflict("Transaksi ini sudah dibatalkan."));
    }
    Ok(sqlx::query_as(
        "SELECT date, subtotal, discount_amount, tax_amount FROM sales WHERE id = $1",
    )
    .bind(id)
    .fetch_one(tx)
    .await?)
}

/// Urutan kunci sama dengan checkout: produk menurut id, baru kemudian batch.
async fn lock_products(tx: &mut PgConnection, ids: &[i64]) -> Result<(), ApiError> {
    sqlx::query("SELECT id FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE")
        .bind(ids)
        .execute(tx)
        .await?;
    Ok(())
}

/// Mengembalikan barang ke batch asalnya. Produk harus sudah dikunci.
async fn restock(
    tx: &mut PgConnection,
    product_id: i64,
    batch_id: i64,
    amount: i32,
    now: NaiveDateTime,
) -> Result<(), ApiError> {
    sqlx::query(
        "UPDATE product_batches SET remaining_quantity = remaining_quantity + $2, updated_at = $3 WHERE id = $1",
    )
    .bind(batch_id)
    .bind(amount)
    .bind(now)
    .execute(&mut *tx)
    .await?;
    sqlx::query("UPDATE products SET stock = stock + $2, updated_at = $3 WHERE id = $1")
        .bind(product_id)
        .bind(amount)
        .bind(now)
        .execute(tx)
        .await?;
    Ok(())
}

// ---------------------------------------------------------------- Batal

#[derive(Deserialize)]
pub struct CancelInput {
    reason: String,
}

pub async fn cancel(
    Refunder(user): Refunder,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<CancelInput>,
) -> Result<StatusCode, ApiError> {
    let reason = required(&input.reason, 500, "Alasan")?;
    let now = now_local();
    let mut tx = state.db.begin().await?;
    let sale = lock_sale(&mut tx, id).await?;
    if sale.date.date() != now.date() {
        return Err(ApiError::invalid(
            "Hanya transaksi hari ini yang bisa dibatalkan. Untuk transaksi lama, gunakan retur.",
        ));
    }
    let has_returns: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM sale_returns WHERE sale_id = $1)")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if has_returns {
        return Err(ApiError::conflict(
            "Sebagian barang sudah diretur. Retur juga sisanya.",
        ));
    }

    let items: Vec<(Option<i64>, i32, i64)> = sqlx::query_as(
        "SELECT i.product_id, i.quantity,
                (SELECT coalesce(sum(b.quantity_used), 0) FROM sale_item_batches b WHERE b.sale_item_id = i.id)
         FROM sale_items i WHERE i.sale_id = $1 AND i.item_type = 'product'",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;
    let mut products = Vec::new();
    for (product_id, sold, recorded) in items {
        match product_id {
            Some(product_id) if i64::from(sold) == recorded => products.push(product_id),
            _ => return Err(ApiError::conflict(INCOMPLETE_BATCHES)),
        }
    }
    lock_products(&mut tx, &products).await?;
    let used: Vec<(i64, i64, i32)> = sqlx::query_as(
        "SELECT i.product_id, b.product_batch_id, b.quantity_used
         FROM sale_item_batches b JOIN sale_items i ON i.id = b.sale_item_id
         WHERE i.sale_id = $1 ORDER BY b.id",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;
    for (product_id, batch_id, amount) in used {
        restock(&mut tx, product_id, batch_id, amount, now).await?;
    }
    sqlx::query(
        "UPDATE sales SET status = 'cancelled', cancelled_at = $2, cancelled_by = $3, cancel_reason = $4,
                updated_at = $2
         WHERE id = $1",
    )
    .bind(id)
    .bind(now)
    .bind(user.id)
    .bind(reason)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

// ---------------------------------------------------------------- Retur

#[derive(Deserialize)]
pub struct ReturnItem {
    sale_item_id: i64,
    quantity: i32,
    /// `false` untuk barang rusak: uang kembali, tetapi barang tidak bisa dijual lagi.
    restock: bool,
}

#[derive(Deserialize)]
pub struct ReturnInput {
    /// Kunci unik per formulir; mengirim ulang kunci yang sama tidak membuat retur baru.
    request_key: Uuid,
    items: Vec<ReturnItem>,
    reason: String,
    refund_method: String,
    /// Uang kembali yang dilihat pengguna. Kosong berarti hanya menghitung, tidak menyimpan.
    expected_total: Option<Decimal>,
}

#[derive(Serialize)]
pub struct ReturnResult {
    id: Option<i64>,
    total: Decimal,
}

#[derive(FromRow)]
struct SoldItem {
    id: i64,
    item_type: String,
    product_id: Option<i64>,
    item_name: String,
    unit_price: Decimal,
    /// Jumlah yang belum pernah diretur.
    left: i64,
}

struct ReturnedLine {
    sale_item_id: i64,
    quantity: i32,
    restocked: bool,
    subtotal: Decimal,
    cogs: Decimal,
    batches: Vec<(i64, i32)>,
}

pub async fn create(
    Refunder(user): Refunder,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<ReturnInput>,
) -> Result<(StatusCode, Json<ReturnResult>), ApiError> {
    if !["cash", "qris", "debit"].contains(&input.refund_method.as_str()) {
        return Err(ApiError::invalid("Cara pengembalian uang tidak valid."));
    }
    let now = now_local();
    let mut tx = state.db.begin().await?;
    let sale = lock_sale(&mut tx, id).await?;
    let existing: Option<(i64, Decimal)> = sqlx::query_as(
        "SELECT id, total FROM sale_returns WHERE request_key = $1 AND sale_id = $2",
    )
    .bind(input.request_key)
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some((id, total)) = existing {
        let id = Some(id);
        return Ok((StatusCode::OK, Json(ReturnResult { id, total })));
    }

    let lines = return_lines(&mut tx, id, &input.items, now).await?;
    let subtotal: Decimal = lines.iter().map(|line| line.subtotal).sum();
    let cogs: Decimal = lines.iter().map(|line| line.cogs).sum();
    let (discount, tax) = proportional(&mut tx, id, &sale, subtotal).await?;
    let total = subtotal - discount + tax;

    // Tanpa commit, perubahan stok di atas dibatalkan database.
    let Some(expected) = input.expected_total else {
        return Ok((StatusCode::OK, Json(ReturnResult { id: None, total })));
    };
    if expected != total {
        return Err(ApiError::conflict(
            "Uang kembali berubah karena ada retur lain. Hitung ulang dulu.",
        ));
    }
    let reason = required(&input.reason, 500, "Alasan")?;

    let return_id: i64 = sqlx::query_scalar(
        "INSERT INTO sale_returns (sale_id, user_id, date, reason, refund_method, subtotal, discount_amount,
                                   tax_amount, total, total_cogs, gross_profit, request_key, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $3, $3) RETURNING id",
    )
    .bind(id)
    .bind(user.id)
    .bind(now)
    .bind(reason)
    .bind(&input.refund_method)
    .bind(subtotal)
    .bind(discount)
    .bind(tax)
    .bind(total)
    .bind(cogs)
    .bind(subtotal - discount - cogs)
    .bind(input.request_key)
    .fetch_one(&mut *tx)
    .await
    .map_err(ApiError::unique("Retur ini sudah pernah diproses."))?;
    for line in &lines {
        insert_line(&mut tx, return_id, line).await?;
    }
    tx.commit().await?;
    let id = Some(return_id);
    Ok((StatusCode::CREATED, Json(ReturnResult { id, total })))
}

/// Memeriksa jumlah yang bisa diretur, mengembalikan stok, dan menghitung modal setiap baris.
async fn return_lines(
    tx: &mut PgConnection,
    sale_id: i64,
    items: &[ReturnItem],
    now: NaiveDateTime,
) -> Result<Vec<ReturnedLine>, ApiError> {
    if items.is_empty() {
        return Err(ApiError::invalid("Pilih barang atau jasa yang diretur."));
    }
    let sold: Vec<SoldItem> = sqlx::query_as(
        "SELECT i.id, i.item_type, i.product_id, i.item_name, i.unit_price,
                i.quantity - (SELECT coalesce(sum(r.quantity), 0) FROM sale_return_items r
                              WHERE r.sale_item_id = i.id) AS left
         FROM sale_items i WHERE i.sale_id = $1",
    )
    .bind(sale_id)
    .fetch_all(&mut *tx)
    .await?;
    let sold: HashMap<i64, SoldItem> = sold.into_iter().map(|item| (item.id, item)).collect();

    let mut seen = HashSet::new();
    let mut products = Vec::new();
    for item in items {
        quantity(item.quantity, 1, "Jumlah retur")?;
        let source = sold
            .get(&item.sale_item_id)
            .filter(|_| seen.insert(item.sale_item_id))
            .ok_or(ApiError::invalid(
                "Barang yang diretur tidak sesuai transaksi.",
            ))?;
        if i64::from(item.quantity) > source.left {
            return Err(ApiError::conflict(format!(
                "{} hanya bisa diretur {} lagi.",
                source.item_name, source.left
            )));
        }
        products.extend(source.product_id);
    }
    lock_products(tx, &products).await?;

    let mut lines = Vec::new();
    for item in items {
        let source = &sold[&item.sale_item_id];
        let mut line = ReturnedLine {
            sale_item_id: item.sale_item_id,
            quantity: item.quantity,
            restocked: item.restock && source.item_type == "product",
            subtotal: source.unit_price * Decimal::from(item.quantity),
            cogs: Decimal::ZERO,
            batches: Vec::new(),
        };
        if source.item_type == "product" {
            take_back(tx, source, &mut line, now).await?;
        }
        lines.push(line);
    }
    Ok(lines)
}

/// Memilih batch asal, dari yang terakhir dipakai. Barang rusak juga dicatat, tetapi modalnya
/// tetap menjadi biaya dan stoknya tidak bertambah.
async fn take_back(
    tx: &mut PgConnection,
    source: &SoldItem,
    line: &mut ReturnedLine,
    now: NaiveDateTime,
) -> Result<(), ApiError> {
    let batches: Vec<(i64, i64, Decimal, i64)> = sqlx::query_as(
        "SELECT b.id, b.product_batch_id, b.unit_cost,
                b.quantity_used - (SELECT coalesce(sum(r.quantity), 0) FROM sale_return_batches r
                                   WHERE r.sale_item_batch_id = b.id)
         FROM sale_item_batches b WHERE b.sale_item_id = $1 ORDER BY b.id DESC",
    )
    .bind(source.id)
    .fetch_all(&mut *tx)
    .await?;
    let mut needed = line.quantity;
    for (used_id, batch_id, unit_cost, left) in batches {
        let amount = needed.min(i32::try_from(left).unwrap_or(0));
        if amount <= 0 {
            continue;
        }
        needed -= amount;
        line.batches.push((used_id, amount));
        if line.restocked {
            let product_id = source
                .product_id
                .ok_or(ApiError::conflict(INCOMPLETE_BATCHES))?;
            line.cogs += unit_cost * Decimal::from(amount);
            restock(tx, product_id, batch_id, amount, now).await?;
        }
    }
    if needed > 0 {
        return Err(ApiError::conflict(INCOMPLETE_BATCHES));
    }
    Ok(())
}

/// Bagian diskon dan pajak untuk barang yang diretur, dibulatkan ke rupiah penuh supaya bisa
/// dikembalikan tunai. Dihitung dari jumlah kumulatif, sehingga
/// setelah semua barang diretur uang yang kembali tepat sama dengan yang dibayar.
async fn proportional(
    tx: &mut PgConnection,
    sale_id: i64,
    sale: &LockedSale,
    subtotal: Decimal,
) -> Result<(Decimal, Decimal), ApiError> {
    if sale.subtotal.is_zero() {
        return Ok((Decimal::ZERO, Decimal::ZERO));
    }
    let (past_subtotal, past_discount, past_tax): (Decimal, Decimal, Decimal) = sqlx::query_as(
        "SELECT coalesce(sum(subtotal), 0), coalesce(sum(discount_amount), 0), coalesce(sum(tax_amount), 0)
         FROM sale_returns WHERE sale_id = $1",
    )
    .bind(sale_id)
    .fetch_one(tx)
    .await?;
    let share = |amount: Decimal| {
        if past_subtotal + subtotal == sale.subtotal {
            return amount;
        }
        ((past_subtotal + subtotal) / sale.subtotal * amount)
            .round_dp_with_strategy(0, RoundingStrategy::MidpointAwayFromZero)
    };
    Ok((
        share(sale.discount_amount) - past_discount,
        share(sale.tax_amount) - past_tax,
    ))
}

async fn insert_line(
    tx: &mut PgConnection,
    return_id: i64,
    line: &ReturnedLine,
) -> Result<(), ApiError> {
    let item_id: i64 = sqlx::query_scalar(
        "INSERT INTO sale_return_items (sale_return_id, sale_item_id, quantity, restocked, subtotal, cogs)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    )
    .bind(return_id)
    .bind(line.sale_item_id)
    .bind(line.quantity)
    .bind(line.restocked)
    .bind(line.subtotal)
    .bind(line.cogs)
    .fetch_one(&mut *tx)
    .await?;
    for (used_id, amount) in &line.batches {
        sqlx::query(
            "INSERT INTO sale_return_batches (sale_return_item_id, sale_item_batch_id, quantity) VALUES ($1, $2, $3)",
        )
        .bind(item_id)
        .bind(used_id)
        .bind(amount)
        .execute(&mut *tx)
        .await?;
    }
    Ok(())
}
