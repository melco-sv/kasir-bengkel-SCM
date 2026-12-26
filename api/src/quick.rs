//! Barang yang lupa diinput: ditambahkan cepat dari kasir, lalu dilengkapi pemilik di menu Produk.
//!
//! Harga belinya belum diketahui saat dijual, jadi modalnya tercatat nol. Begitu harga beli diisi,
//! modal dan laba penjualan serta retur yang memakai stok itu dihitung ulang pada tanggal aslinya.

use axum::{Json, extract::State, http::StatusCode};
use rust_decimal::Decimal;
use serde::Deserialize;
use sqlx::PgConnection;

use crate::{
    AppState,
    auth::CurrentUser,
    catalog::{
        CODE_TAKEN, CatalogProduct, catalog_products, check_category, check_code_is_not_barcode,
        insert_batch,
    },
    common::{Body, money, optional, quantity, required},
    error::ApiError,
    now_local,
};

/// Tempat sementara untuk barang tanpa kategori. Tidak pernah ditawarkan sebagai pilihan.
pub const HOLDING_CATEGORY: &str = "belum-dikategorikan";

#[derive(Deserialize)]
pub struct QuickProductInput {
    name: String,
    selling_price: Decimal,
    stock: i32,
    /// Kosong berarti dibuatkan kode sementara.
    code: Option<String>,
    category_id: Option<i64>,
}

/// Terbuka untuk semua kasir, supaya penjualan tidak tertahan karena barangnya belum tercatat.
pub async fn create(
    user: CurrentUser,
    State(state): State<AppState>,
    Body(input): Body<QuickProductInput>,
) -> Result<(StatusCode, Json<CatalogProduct>), ApiError> {
    let name = required(&input.name, 255, "Nama barang")?;
    let selling_price = money(input.selling_price, "Harga jual")?;
    if selling_price.is_zero() {
        return Err(ApiError::invalid("Harga jual wajib diisi."));
    }
    let stock = quantity(input.stock, 1, "Stok")?;
    let code = optional(&input.code, 100, "Kode barang")?;
    let now = now_local();

    let mut tx = state.db.begin().await?;
    // Dua kasir yang menambah barang yang sama bergantian di sini, jadi yang kedua mendapat pesan.
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended(lower($1), 2))")
        .bind(&name)
        .execute(&mut *tx)
        .await?;
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM products WHERE lower(name) = lower($1) AND deleted_at IS NULL)",
    )
    .bind(&name)
    .fetch_one(&mut *tx)
    .await?;
    if exists {
        return Err(ApiError::conflict(format!(
            "{name} sudah ada di data produk. Kalau tidak bisa dipilih, stoknya habis atau sedang dinonaktifkan."
        )));
    }
    let category_id = match input.category_id {
        Some(id) => {
            check_category(&mut tx, id).await?;
            id
        }
        None => holding_category(&mut tx).await?,
    };

    let id: i64 = sqlx::query_scalar("SELECT nextval(pg_get_serial_sequence('products', 'id'))")
        .fetch_one(&mut *tx)
        .await?;
    let code = code.unwrap_or_else(|| format!("BARU-{id}"));
    sqlx::query(
        "INSERT INTO products (id, category_id, code, name, selling_price, stock, is_incomplete, added_by,
                               created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8, $8)",
    )
    .bind(id)
    .bind(category_id)
    .bind(&code)
    .bind(&name)
    .bind(selling_price)
    .bind(stock)
    .bind(user.id)
    .bind(now)
    .execute(&mut *tx)
    .await
    .map_err(ApiError::unique(CODE_TAKEN))?;
    check_code_is_not_barcode(&mut tx, id, &code).await?;
    insert_batch(&mut tx, id, stock, Decimal::ZERO).await?;
    let product = catalog_products(&mut tx, user.can_manage_stock, Some(id))
        .await?
        .pop()
        .ok_or(ApiError::NotFound)?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(product)))
}

async fn holding_category(tx: &mut PgConnection) -> Result<i64, ApiError> {
    sqlx::query(
        "INSERT INTO categories (name, slug, created_at, updated_at) VALUES ('Belum dikategorikan', $1, $2, $2)
         ON CONFLICT (slug) DO NOTHING",
    )
    .bind(HOLDING_CATEGORY)
    .bind(now_local())
    .execute(&mut *tx)
    .await?;
    Ok(
        sqlx::query_scalar("SELECT id FROM categories WHERE slug = $1")
            .bind(HOLDING_CATEGORY)
            .fetch_one(tx)
            .await?,
    )
}

/// Mengunci produk dan memberi tahu apakah datanya belum lengkap. Penjualannya dikunci lebih dulu,
/// dengan urutan yang sama seperti pembatalan dan retur, supaya tidak saling menunggu.
pub async fn lock_incomplete(tx: &mut PgConnection, id: i64) -> Result<bool, ApiError> {
    sqlx::query(
        "SELECT id FROM sales WHERE id IN
             (SELECT i.sale_id FROM sale_items i JOIN products p ON p.id = i.product_id
              WHERE p.id = $1 AND p.is_incomplete)
         ORDER BY id FOR UPDATE",
    )
    .bind(id)
    .execute(&mut *tx)
    .await?;
    sqlx::query_scalar(
        "SELECT is_incomplete FROM products WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(tx)
    .await?
    .ok_or(ApiError::NotFound)
}

/// Mengisi modal stok yang belum diketahui, lalu menghitung ulang laba yang memakainya. Stok dari
/// pembelian tidak disentuh karena harganya sudah pasti. Uang yang diterima tidak berubah.
pub async fn fill_costs(
    tx: &mut PgConnection,
    product_id: i64,
    purchase_price: Decimal,
) -> Result<(), ApiError> {
    let now = now_local();
    let batches: Vec<i64> = sqlx::query_scalar(
        "UPDATE product_batches SET purchase_price = $2, updated_at = $3
         WHERE product_id = $1 AND purchase_item_id IS NULL AND purchase_price = 0 RETURNING id",
    )
    .bind(product_id)
    .bind(purchase_price)
    .bind(now)
    .fetch_all(&mut *tx)
    .await?;
    let items: Vec<i64> = sqlx::query_scalar(
        "UPDATE sale_item_batches SET unit_cost = $2, total_cost = $2 * quantity_used, updated_at = $3
         WHERE product_batch_id = ANY($1) RETURNING sale_item_id",
    )
    .bind(&batches)
    .bind(purchase_price)
    .bind(now)
    .fetch_all(&mut *tx)
    .await?;
    let sales: Vec<i64> = sqlx::query_scalar(
        "UPDATE sale_items i SET updated_at = $2,
                cogs = (SELECT sum(b.total_cost) FROM sale_item_batches b WHERE b.sale_item_id = i.id)
         WHERE id = ANY($1) RETURNING sale_id",
    )
    .bind(&items)
    .bind(now)
    .fetch_all(&mut *tx)
    .await?;
    sqlx::query(
        "UPDATE sales s SET total_cogs = c.cogs, gross_profit = s.subtotal - s.discount_amount - c.cogs,
                updated_at = $2
         FROM (SELECT sale_id, sum(cogs) AS cogs FROM sale_items WHERE sale_id = ANY($1) GROUP BY sale_id) c
         WHERE s.id = c.sale_id",
    )
    .bind(&sales)
    .bind(now)
    .execute(&mut *tx)
    .await?;
    // Barang rusak tidak mengembalikan modal, sama seperti saat retur dicatat.
    sqlx::query(
        "UPDATE sale_return_items r
         SET cogs = (SELECT sum(b.quantity * u.unit_cost) FROM sale_return_batches b
                     JOIN sale_item_batches u ON u.id = b.sale_item_batch_id WHERE b.sale_return_item_id = r.id)
         WHERE r.sale_item_id = ANY($1) AND r.restocked",
    )
    .bind(&items)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "UPDATE sale_returns r SET total_cogs = c.cogs, gross_profit = r.subtotal - r.discount_amount - c.cogs,
                updated_at = $2
         FROM (SELECT sale_return_id, sum(cogs) AS cogs FROM sale_return_items GROUP BY sale_return_id) c
         WHERE r.id = c.sale_return_id AND r.sale_id = ANY($1)",
    )
    .bind(&sales)
    .bind(now)
    .execute(tx)
    .await?;
    Ok(())
}
