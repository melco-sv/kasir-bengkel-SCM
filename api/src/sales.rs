//! Kasir: checkout dengan pengurangan stok FIFO, dan rincian penjualan untuk struk.

use std::collections::{HashMap, HashSet};

use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use rust_decimal::{Decimal, RoundingStrategy};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection, PgPool};
use uuid::Uuid;

use crate::{
    AppState,
    auth::CurrentUser,
    common::{Body, Created, max_money, money, optional, quantity},
    error::ApiError,
    invoice, now_local,
};

// ---------------------------------------------------------------- Rincian penjualan

#[derive(Serialize, FromRow)]
pub struct Sale {
    pub id: i64,
    pub invoice_number: String,
    pub date: NaiveDateTime,
    pub status: String,
    pub payment_method: String,
    pub subtotal: Decimal,
    pub discount_amount: Decimal,
    pub tax_percentage: Decimal,
    pub tax_amount: Decimal,
    pub total: Decimal,
    /// Modal dan laba hanya untuk pengguna yang boleh melihat laporan.
    pub total_cogs: Option<Decimal>,
    pub gross_profit: Option<Decimal>,
    pub amount_paid: Decimal,
    pub change_amount: Decimal,
    pub notes: Option<String>,
    pub cashier: String,
    pub customer: Option<String>,
    pub customer_phone: Option<String>,
    pub vehicle: Option<String>,
    pub cancelled_at: Option<NaiveDateTime>,
    pub cancelled_by: Option<String>,
    pub cancel_reason: Option<String>,
}

#[derive(Serialize, FromRow)]
pub struct SaleItem {
    pub id: i64,
    pub item_type: String,
    pub item_name: String,
    pub unit: Option<String>,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub subtotal: Decimal,
    pub cogs: Option<Decimal>,
    pub returned: i64,
}

#[derive(Serialize, FromRow)]
pub struct SaleReturn {
    pub id: i64,
    pub date: NaiveDateTime,
    pub user: String,
    pub reason: String,
    pub refund_method: String,
    pub total: Decimal,
    #[sqlx(skip)]
    pub items: Vec<SaleReturnItem>,
}

#[derive(Serialize, FromRow)]
pub struct SaleReturnItem {
    #[serde(skip)]
    pub sale_return_id: i64,
    pub item_name: String,
    pub quantity: i32,
    /// Barang rusak tidak kembali ke stok; jasa selalu kosong.
    pub restocked: Option<bool>,
}

#[derive(Serialize)]
pub struct SaleDetail {
    #[serde(flatten)]
    pub sale: Sale,
    pub items: Vec<SaleItem>,
    pub returns: Vec<SaleReturn>,
    pub can_cancel: bool,
    pub can_return: bool,
}

pub async fn show(
    user: CurrentUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<SaleDetail>, ApiError> {
    Ok(Json(load(&state.db, &user, id).await?))
}

pub async fn load(db: &PgPool, user: &CurrentUser, id: i64) -> Result<SaleDetail, ApiError> {
    let sale: Sale = sqlx::query_as(
        "SELECT s.id, s.invoice_number, s.date, s.status, s.payment_method, s.subtotal, s.discount_amount,
                s.tax_percentage, s.tax_amount, s.total,
                CASE WHEN $2 THEN s.total_cogs END AS total_cogs,
                CASE WHEN $2 THEN s.gross_profit END AS gross_profit, s.amount_paid, s.change_amount, s.notes, u.name AS cashier, c.name AS customer, c.phone AS customer_phone,
                v.plate_number AS vehicle, s.cancelled_at, x.name AS cancelled_by, s.cancel_reason
         FROM sales s JOIN users u ON u.id = s.user_id
         LEFT JOIN users x ON x.id = s.cancelled_by
         LEFT JOIN customers c ON c.id = s.customer_id
         LEFT JOIN vehicles v ON v.id = s.vehicle_id
         WHERE s.id = $1 AND s.deleted_at IS NULL",
    )
    .bind(id)
    .bind(user.can_view_reports)
    .fetch_optional(db)
    .await?
    .ok_or(ApiError::NotFound)?;
    let items: Vec<SaleItem> = sqlx::query_as(
        "SELECT i.id, i.item_type, i.item_name, p.unit, i.quantity, i.unit_price, i.subtotal,
                CASE WHEN $2 THEN i.cogs END AS cogs,
                (SELECT coalesce(sum(r.quantity), 0) FROM sale_return_items r WHERE r.sale_item_id = i.id) AS returned
         FROM sale_items i LEFT JOIN products p ON p.id = i.product_id
         WHERE i.sale_id = $1 ORDER BY i.item_type, i.id",
    )
    .bind(id)
    .bind(user.can_view_reports)
    .fetch_all(db)
    .await?;
    let returns = load_returns(db, id).await?;

    let correctable = user.can_refund && sale.status == "completed";
    Ok(SaleDetail {
        can_cancel: correctable && returns.is_empty() && sale.date.date() == now_local().date(),
        can_return: correctable
            && items
                .iter()
                .any(|item| item.returned < i64::from(item.quantity)),
        sale,
        items,
        returns,
    })
}

async fn load_returns(db: &PgPool, sale_id: i64) -> Result<Vec<SaleReturn>, ApiError> {
    let mut returns: Vec<SaleReturn> = sqlx::query_as(
        r#"SELECT r.id, r.date, u.name AS "user", r.reason, r.refund_method, r.total
           FROM sale_returns r JOIN users u ON u.id = r.user_id WHERE r.sale_id = $1 ORDER BY r.id"#,
    )
    .bind(sale_id)
    .fetch_all(db)
    .await?;
    let items: Vec<SaleReturnItem> = sqlx::query_as(
        "SELECT ri.sale_return_id, i.item_name, ri.quantity,
                CASE WHEN i.item_type = 'product' THEN ri.restocked END AS restocked
         FROM sale_return_items ri JOIN sale_items i ON i.id = ri.sale_item_id
         WHERE i.sale_id = $1 ORDER BY ri.id",
    )
    .bind(sale_id)
    .fetch_all(db)
    .await?;
    for item in items {
        if let Some(parent) = returns.iter_mut().find(|r| r.id == item.sale_return_id) {
            parent.items.push(item);
        }
    }
    Ok(returns)
}

// ---------------------------------------------------------------- Checkout

#[derive(Clone, Copy, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
enum ItemType {
    Product,
    Service,
}

#[derive(Deserialize)]
pub struct CheckoutItem {
    #[serde(rename = "type")]
    item_type: ItemType,
    id: i64,
    quantity: i32,
    /// Harga nego. Kosong berarti memakai harga normal di database.
    custom_price: Option<Decimal>,
}

#[derive(Deserialize)]
pub struct CheckoutInput {
    /// Kunci unik per keranjang; mengirim ulang kunci yang sama tidak membuat transaksi baru.
    checkout_key: Uuid,
    items: Vec<CheckoutItem>,
    customer_id: Option<i64>,
    vehicle_id: Option<i64>,
    #[serde(default)]
    discount_amount: Decimal,
    #[serde(default)]
    tax_percentage: Decimal,
    payment_method: String,
    #[serde(default)]
    amount_paid: Decimal,
    /// Total yang dilihat kasir. Ditolak jika berbeda dengan hitungan server.
    expected_total: Decimal,
    notes: Option<String>,
}

struct Line {
    item_type: ItemType,
    id: i64,
    name: String,
    quantity: i32,
    unit_price: Decimal,
    subtotal: Decimal,
    cogs: Decimal,
    /// Batch yang dipakai: (id batch, jumlah, harga beli).
    batches: Vec<(i64, i32, Decimal)>,
}

struct Totals {
    subtotal: Decimal,
    discount: Decimal,
    tax: Decimal,
    total: Decimal,
}

fn totals(subtotal: Decimal, discount: Decimal, tax_percentage: Decimal) -> Totals {
    let discount = discount.min(subtotal);
    let after_discount = subtotal - discount;
    let tax = (after_discount * tax_percentage / Decimal::ONE_HUNDRED)
        .round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero);
    Totals {
        subtotal,
        discount,
        tax,
        total: after_discount + tax,
    }
}

pub async fn checkout(
    user: CurrentUser,
    State(state): State<AppState>,
    Body(input): Body<CheckoutInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let notes = optional(&input.notes, 500, "Catatan")?;
    validate(&input)?;

    let mut tx = state.db.begin().await?;

    // Permintaan ganda dari keranjang yang sama menunggu di sini, lalu menerima transaksi yang pertama.
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1, 1))")
        .bind(input.checkout_key.to_string())
        .execute(&mut *tx)
        .await?;
    let existing: Option<i64> =
        sqlx::query_scalar("SELECT id FROM sales WHERE checkout_key = $1 AND user_id = $2")
            .bind(input.checkout_key)
            .bind(user.id)
            .fetch_optional(&mut *tx)
            .await?;
    if let Some(id) = existing {
        return Ok((StatusCode::OK, Json(Created { id })));
    }

    check_customer(&mut tx, input.customer_id, input.vehicle_id).await?;
    let mut lines = price_lines(&mut tx, &input.items).await?;
    let subtotal: Decimal = lines.iter().map(|line| line.subtotal).sum();
    let totals = totals(subtotal, input.discount_amount, input.tax_percentage);
    if totals.total > max_money() {
        return Err(ApiError::invalid("Total transaksi terlalu besar."));
    }
    if totals.total != input.expected_total {
        return Err(ApiError::conflict(
            "Harga berubah sejak keranjang dibuat. Periksa kembali totalnya.",
        ));
    }
    let is_cash = input.payment_method == "cash";
    if is_cash && input.amount_paid < totals.total {
        return Err(ApiError::invalid("Uang pembayaran kurang."));
    }
    let amount_paid = if is_cash {
        input.amount_paid
    } else {
        totals.total
    };

    let now = now_local();
    take_stock(&mut tx, &mut lines, now).await?;
    let cogs: Decimal = lines.iter().map(|line| line.cogs).sum();
    let invoice_number = invoice::next_sale(&mut tx, now.date()).await?;

    let sale_id: i64 = sqlx::query_scalar(
        "INSERT INTO sales (invoice_number, date, customer_id, vehicle_id, user_id, subtotal, discount_amount,
                            tax_percentage, tax_amount, total, total_cogs, gross_profit, amount_paid,
                            change_amount, payment_method, status, notes, checkout_key, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'completed', $16, $17, $2, $2)
         RETURNING id",
    )
    .bind(invoice_number)
    .bind(now)
    .bind(input.customer_id)
    .bind(input.vehicle_id)
    .bind(user.id)
    .bind(totals.subtotal)
    .bind(totals.discount)
    .bind(input.tax_percentage)
    .bind(totals.tax)
    .bind(totals.total)
    .bind(cogs)
    // Pajak bukan laba.
    .bind(totals.subtotal - totals.discount - cogs)
    .bind(amount_paid)
    .bind(amount_paid - totals.total)
    .bind(&input.payment_method)
    .bind(notes)
    .bind(input.checkout_key)
    .fetch_one(&mut *tx)
    .await
    .map_err(ApiError::unique("Transaksi ini sudah pernah diproses."))?;

    for line in &lines {
        insert_line(&mut tx, sale_id, line, now).await?;
    }
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(Created { id: sale_id })))
}

fn validate(input: &CheckoutInput) -> Result<(), ApiError> {
    if input.items.is_empty() {
        return Err(ApiError::invalid("Keranjang kosong."));
    }
    let mut seen = HashSet::new();
    for item in &input.items {
        quantity(item.quantity, 1, "Jumlah barang")?;
        if let Some(price) = item.custom_price {
            money(price, "Harga")?;
        }
        if !seen.insert((item.item_type, item.id)) {
            return Err(ApiError::invalid(
                "Ada barang yang tercatat dua kali di keranjang.",
            ));
        }
    }
    money(input.discount_amount, "Diskon")?;
    money(input.amount_paid, "Jumlah dibayar")?;
    if money(input.tax_percentage, "Pajak")? > Decimal::ONE_HUNDRED {
        return Err(ApiError::invalid("Pajak maksimal 100%."));
    }
    if !["cash", "qris", "debit"].contains(&input.payment_method.as_str()) {
        return Err(ApiError::invalid("Metode pembayaran tidak valid."));
    }
    Ok(())
}

async fn check_customer(
    tx: &mut PgConnection,
    customer_id: Option<i64>,
    vehicle_id: Option<i64>,
) -> Result<(), ApiError> {
    let valid: bool = sqlx::query_scalar(
        "SELECT ($1::bigint IS NULL OR EXISTS (SELECT 1 FROM customers WHERE id = $1 AND deleted_at IS NULL))
            AND ($2::bigint IS NULL OR EXISTS (SELECT 1 FROM vehicles WHERE id = $2 AND customer_id = $1 AND deleted_at IS NULL))",
    )
    .bind(customer_id)
    .bind(vehicle_id)
    .fetch_one(tx)
    .await?;
    if valid {
        Ok(())
    } else {
        Err(ApiError::invalid("Pelanggan atau kendaraan tidak valid."))
    }
}

/// Mengunci produk (urut id) dan mengambil nama serta harga dari database.
async fn price_lines(tx: &mut PgConnection, items: &[CheckoutItem]) -> Result<Vec<Line>, ApiError> {
    let ids = |wanted: ItemType| -> Vec<i64> {
        items
            .iter()
            .filter(|item| item.item_type == wanted)
            .map(|item| item.id)
            .collect()
    };
    let products: Vec<(i64, String, Decimal)> = sqlx::query_as(
        "SELECT id, name, selling_price FROM products
         WHERE id = ANY($1) AND is_active AND deleted_at IS NULL ORDER BY id FOR UPDATE",
    )
    .bind(ids(ItemType::Product))
    .fetch_all(&mut *tx)
    .await?;
    let services: Vec<(i64, String, Decimal)> = sqlx::query_as(
        "SELECT id, name, price FROM services WHERE id = ANY($1) AND is_active AND deleted_at IS NULL",
    )
    .bind(ids(ItemType::Service))
    .fetch_all(tx)
    .await?;
    let known: HashMap<(ItemType, i64), (String, Decimal)> = products
        .into_iter()
        .map(|(id, name, price)| ((ItemType::Product, id), (name, price)))
        .chain(
            services
                .into_iter()
                .map(|(id, name, price)| ((ItemType::Service, id), (name, price))),
        )
        .collect();

    items
        .iter()
        .map(|item| {
            let (name, price) = known
                .get(&(item.item_type, item.id))
                .ok_or(ApiError::invalid(
                    "Ada barang atau jasa di keranjang yang sudah tidak dijual.",
                ))?;
            let unit_price = item.custom_price.unwrap_or(*price);
            Ok(Line {
                item_type: item.item_type,
                id: item.id,
                name: name.clone(),
                quantity: item.quantity,
                unit_price,
                subtotal: unit_price * Decimal::from(item.quantity),
                cogs: Decimal::ZERO,
                batches: Vec::new(),
            })
        })
        .collect()
}

/// Mengurangi stok dari batch terlama dan mengisi HPP setiap baris. Produk harus sudah dikunci.
async fn take_stock(
    tx: &mut PgConnection,
    lines: &mut [Line],
    now: NaiveDateTime,
) -> Result<(), ApiError> {
    for line in lines
        .iter_mut()
        .filter(|line| line.item_type == ItemType::Product)
    {
        let batches: Vec<(i64, i32, Decimal)> = sqlx::query_as(
            "SELECT id, remaining_quantity, purchase_price FROM product_batches
             WHERE product_id = $1 AND remaining_quantity > 0 ORDER BY batch_date, id FOR UPDATE",
        )
        .bind(line.id)
        .fetch_all(&mut *tx)
        .await?;
        let available: i64 = batches
            .iter()
            .map(|(_, remaining, _)| i64::from(*remaining))
            .sum();
        if available < i64::from(line.quantity) {
            return Err(ApiError::conflict(format!(
                "Stok {} tidak cukup. Diminta {}, tersedia {available}.",
                line.name, line.quantity
            )));
        }

        let mut needed = line.quantity;
        for (batch_id, remaining, price) in batches {
            if needed == 0 {
                break;
            }
            let used = needed.min(remaining);
            needed -= used;
            line.cogs += price * Decimal::from(used);
            line.batches.push((batch_id, used, price));
            sqlx::query(
                "UPDATE product_batches SET remaining_quantity = remaining_quantity - $2, updated_at = $3
                 WHERE id = $1",
            )
            .bind(batch_id)
            .bind(used)
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }
        sqlx::query("UPDATE products SET stock = stock - $2, updated_at = $3 WHERE id = $1")
            .bind(line.id)
            .bind(line.quantity)
            .bind(now)
            .execute(&mut *tx)
            .await?;
    }
    Ok(())
}

async fn insert_line(
    tx: &mut PgConnection,
    sale_id: i64,
    line: &Line,
    now: NaiveDateTime,
) -> Result<(), ApiError> {
    let (item_type, product_id, service_id) = match line.item_type {
        ItemType::Product => ("product", Some(line.id), None),
        ItemType::Service => ("service", None, Some(line.id)),
    };
    let item_id: i64 = sqlx::query_scalar(
        "INSERT INTO sale_items (sale_id, item_type, product_id, service_id, item_name, quantity, unit_price,
                                 subtotal, cogs, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10) RETURNING id",
    )
    .bind(sale_id)
    .bind(item_type)
    .bind(product_id)
    .bind(service_id)
    .bind(&line.name)
    .bind(line.quantity)
    .bind(line.unit_price)
    .bind(line.subtotal)
    .bind(line.cogs)
    .bind(now)
    .fetch_one(&mut *tx)
    .await?;
    for (batch_id, used, price) in &line.batches {
        sqlx::query(
            "INSERT INTO sale_item_batches (sale_item_id, product_batch_id, quantity_used, unit_cost, total_cost,
                                            created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $6)",
        )
        .bind(item_id)
        .bind(batch_id)
        .bind(used)
        .bind(price)
        .bind(price * Decimal::from(*used))
        .bind(now)
        .execute(&mut *tx)
        .await?;
    }
    Ok(())
}
