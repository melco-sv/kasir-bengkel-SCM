//! Kategori, produk beserta stok dan barcode, foto produk, dan jasa.

use std::path::PathBuf;

use axum::{
    Json,
    body::Bytes,
    extract::{Path, Query, State},
    http::{HeaderName, StatusCode, header},
};
use chrono::NaiveDateTime;
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection};

use crate::{
    AppState,
    auth::{CurrentUser, StockManager},
    common::{
        Body, Created, ListQuery, PAGE_SIZE, Page, like_pattern, money, optional, page_number,
        quantity, required,
    },
    error::ApiError,
    now_local,
    people::changed,
    quick,
};

pub const MAX_IMAGE_BYTES: usize = 2 * 1024 * 1024;
pub const CODE_TAKEN: &str = "Kode sudah dipakai, mungkin oleh produk yang sudah dihapus.";
const BARCODE_TAKEN: &str = "Barcode sudah dipakai produk lain.";

// ---------------------------------------------------------------- Katalog kasir

#[derive(Serialize, FromRow)]
pub struct Category {
    id: i64,
    name: String,
}

#[derive(Serialize, FromRow)]
pub struct CatalogProduct {
    id: i64,
    category_id: i64,
    code: String,
    name: String,
    unit: String,
    /// Hanya untuk pengguna yang mengelola stok.
    purchase_price: Option<Decimal>,
    selling_price: Decimal,
    stock: i32,
    image: Option<String>,
    barcodes: Vec<String>,
}

#[derive(Serialize, FromRow)]
pub struct ServiceRow {
    id: i64,
    name: String,
    price: Decimal,
    description: Option<String>,
    is_active: bool,
}

#[derive(Serialize)]
pub struct Catalog {
    categories: Vec<Category>,
    products: Vec<CatalogProduct>,
    services: Vec<ServiceRow>,
}

/// Semua yang bisa dijual, dimuat sekali agar pencarian dan scan di kasir terasa seketika.
pub async fn catalog(
    user: CurrentUser,
    State(state): State<AppState>,
) -> Result<Json<Catalog>, ApiError> {
    let mut connection = state.db.acquire().await?;
    let products = catalog_products(&mut connection, user.can_manage_stock, None).await?;
    let services = sqlx::query_as(
        "SELECT id, name, price, description, is_active FROM services
         WHERE is_active AND deleted_at IS NULL ORDER BY name, id",
    )
    .fetch_all(&mut *connection)
    .await?;
    drop(connection);
    let Json(categories) = list_categories(user, State(state)).await?;
    Ok(Json(Catalog {
        categories,
        products,
        services,
    }))
}

/// Produk yang dijual, atau hanya produk `only`. Harga beli yang belum diketahui dikirim kosong.
pub async fn catalog_products(
    db: &mut PgConnection,
    with_cost: bool,
    only: Option<i64>,
) -> Result<Vec<CatalogProduct>, ApiError> {
    Ok(sqlx::query_as(
        "SELECT p.id, p.category_id, p.code, p.name, p.unit,
                CASE WHEN $1 AND NOT (p.is_incomplete AND p.purchase_price = 0) THEN p.purchase_price END AS purchase_price,
                p.selling_price, p.stock, p.image,
                array(SELECT b.barcode::text FROM product_barcodes b WHERE b.product_id = p.id ORDER BY b.id) AS barcodes
         FROM products p WHERE p.is_active AND p.deleted_at IS NULL AND ($2::bigint IS NULL OR p.id = $2)
         ORDER BY p.name, p.id",
    )
    .bind(with_cost)
    .bind(only)
    .fetch_all(db)
    .await?)
}

pub async fn list_categories(
    _: CurrentUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<Category>>, ApiError> {
    let categories =
        sqlx::query_as("SELECT id, name FROM categories WHERE slug <> $1 ORDER BY name")
            .bind(quick::HOLDING_CATEGORY)
            .fetch_all(&state.db)
            .await?;
    Ok(Json(categories))
}

// ---------------------------------------------------------------- Produk

#[derive(Deserialize)]
pub struct ProductFilter {
    search: Option<String>,
    category_id: Option<i64>,
    #[serde(default)]
    low_stock: bool,
    /// Hanya barang tambahan dari kasir yang datanya belum dilengkapi.
    #[serde(default)]
    incomplete: bool,
    page: Option<i64>,
}

#[derive(Serialize, FromRow)]
pub struct ProductRow {
    id: i64,
    category_id: i64,
    category: String,
    code: String,
    name: String,
    unit: String,
    purchase_price: Decimal,
    selling_price: Decimal,
    stock: i32,
    minimum_stock: i32,
    is_active: bool,
    image: Option<String>,
    is_incomplete: bool,
    added_by: Option<String>,
    created_at: Option<NaiveDateTime>,
}

#[derive(Serialize)]
pub struct ProductDetail {
    #[serde(flatten)]
    product: ProductRow,
    barcodes: Vec<String>,
}

#[derive(Deserialize)]
pub struct ProductInput {
    category_id: i64,
    code: String,
    name: String,
    unit: String,
    #[serde(default)]
    purchase_price: Decimal,
    selling_price: Decimal,
    minimum_stock: i32,
    is_active: bool,
    /// Hanya dipakai saat produk dibuat. Setelah itu stok diubah lewat `/stock`.
    #[serde(default)]
    stock: i32,
    #[serde(default)]
    barcodes: Vec<String>,
}

impl ProductInput {
    fn validate(self) -> Result<Self, ApiError> {
        Ok(Self {
            category_id: self.category_id,
            code: required(&self.code, 100, "Kode produk")?,
            name: required(&self.name, 255, "Nama produk")?,
            unit: required(&self.unit, 50, "Satuan")?,
            purchase_price: money(self.purchase_price, "Harga beli")?,
            selling_price: money(self.selling_price, "Harga jual")?,
            minimum_stock: quantity(self.minimum_stock, 0, "Stok minimum")?,
            is_active: self.is_active,
            stock: quantity(self.stock, 0, "Stok")?,
            barcodes: clean_barcodes(&self.barcodes)?,
        })
    }
}

fn clean_barcodes(codes: &[String]) -> Result<Vec<String>, ApiError> {
    let mut result = Vec::new();
    for code in codes.iter().filter(|code| !code.trim().is_empty()) {
        let code = required(code, 100, "Barcode")?;
        if !result.contains(&code) {
            result.push(code);
        }
    }
    Ok(result)
}

pub async fn list_products(
    _: StockManager,
    State(state): State<AppState>,
    Query(filter): Query<ProductFilter>,
) -> Result<Json<Page<ProductRow>>, ApiError> {
    let pattern = like_pattern(filter.search.as_deref());
    let page = page_number(filter.page);
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM products
         WHERE deleted_at IS NULL AND (name ILIKE $1 OR code ILIKE $1)
           AND ($2::bigint IS NULL OR category_id = $2) AND (NOT $3 OR stock <= minimum_stock)
           AND (NOT $4 OR is_incomplete)",
    )
    .bind(&pattern)
    .bind(filter.category_id)
    .bind(filter.low_stock)
    .bind(filter.incomplete)
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT p.id, p.category_id, c.name AS category, p.code, p.name, p.unit, p.purchase_price,
                p.selling_price, p.stock, p.minimum_stock, p.is_active, p.image, p.is_incomplete, u.name AS added_by,
                p.created_at
         FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN users u ON u.id = p.added_by
         WHERE p.deleted_at IS NULL AND (p.name ILIKE $1 OR p.code ILIKE $1)
           AND ($2::bigint IS NULL OR p.category_id = $2) AND (NOT $3 OR p.stock <= p.minimum_stock)
           AND (NOT $4 OR p.is_incomplete)
         ORDER BY p.created_at DESC NULLS LAST, p.id DESC LIMIT $5 OFFSET $6",
    )
    .bind(&pattern)
    .bind(filter.category_id)
    .bind(filter.low_stock)
    .bind(filter.incomplete)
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

pub async fn show_product(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<ProductDetail>, ApiError> {
    let product = sqlx::query_as(
        "SELECT p.id, p.category_id, c.name AS category, p.code, p.name, p.unit, p.purchase_price,
                p.selling_price, p.stock, p.minimum_stock, p.is_active, p.image, p.is_incomplete, u.name AS added_by,
                p.created_at
         FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN users u ON u.id = p.added_by
         WHERE p.id = $1 AND p.deleted_at IS NULL",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(ApiError::NotFound)?;
    let barcodes = sqlx::query_scalar(
        "SELECT barcode FROM product_barcodes WHERE product_id = $1 ORDER BY id",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(ProductDetail { product, barcodes }))
}

pub async fn create_product(
    _: StockManager,
    State(state): State<AppState>,
    Body(input): Body<ProductInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let input = input.validate()?;
    let mut tx = state.db.begin().await?;
    check_category(&mut tx, input.category_id).await?;
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO products (category_id, code, name, unit, purchase_price, selling_price, stock,
                               minimum_stock, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10) RETURNING id",
    )
    .bind(input.category_id)
    .bind(&input.code)
    .bind(&input.name)
    .bind(&input.unit)
    .bind(input.purchase_price)
    .bind(input.selling_price)
    .bind(input.stock)
    .bind(input.minimum_stock)
    .bind(input.is_active)
    .bind(now_local())
    .fetch_one(&mut *tx)
    .await
    .map_err(ApiError::unique(CODE_TAKEN))?;
    if input.stock > 0 {
        insert_batch(&mut tx, id, input.stock, input.purchase_price).await?;
    }
    check_code_is_not_barcode(&mut tx, id, &input.code).await?;
    add_codes(&mut tx, id, &input.barcodes).await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

/// Menyimpan barang tambahan dari kasir di sini sekaligus menandai datanya sudah lengkap.
pub async fn update_product(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<ProductInput>,
) -> Result<StatusCode, ApiError> {
    let input = input.validate()?;
    let mut tx = state.db.begin().await?;
    let incomplete = quick::lock_incomplete(&mut tx, id).await?;
    check_category(&mut tx, input.category_id).await?;
    sqlx::query(
        "UPDATE products SET category_id = $2, code = $3, name = $4, unit = $5, purchase_price = $6,
                selling_price = $7, minimum_stock = $8, is_active = $9, is_incomplete = false,
                updated_at = $10
         WHERE id = $1",
    )
    .bind(id)
    .bind(input.category_id)
    .bind(&input.code)
    .bind(&input.name)
    .bind(&input.unit)
    .bind(input.purchase_price)
    .bind(input.selling_price)
    .bind(input.minimum_stock)
    .bind(input.is_active)
    .bind(now_local())
    .execute(&mut *tx)
    .await
    .map_err(ApiError::unique(CODE_TAKEN))?;
    if incomplete {
        quick::fill_costs(&mut tx, id, input.purchase_price).await?;
    }
    sqlx::query("DELETE FROM product_barcodes WHERE product_id = $1 AND barcode <> ALL($2)")
        .bind(id)
        .bind(&input.barcodes)
        .execute(&mut *tx)
        .await?;
    check_code_is_not_barcode(&mut tx, id, &input.code).await?;
    add_codes(&mut tx, id, &input.barcodes).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn delete_product(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let result =
        sqlx::query("UPDATE products SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL")
            .bind(id)
            .bind(now_local())
            .execute(&state.db)
            .await?;
    changed(result.rows_affected())
}

pub async fn check_category(tx: &mut PgConnection, id: i64) -> Result<(), ApiError> {
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM categories WHERE id = $1 AND slug <> $2)")
            .bind(id)
            .bind(quick::HOLDING_CATEGORY)
            .fetch_one(tx)
            .await?;
    if exists {
        Ok(())
    } else {
        Err(ApiError::invalid("Kategori tidak valid."))
    }
}

// ---------------------------------------------------------------- Barcode

#[derive(Deserialize)]
pub struct BarcodeInput {
    codes: Vec<String>,
}

pub async fn add_barcodes(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<BarcodeInput>,
) -> Result<StatusCode, ApiError> {
    let codes = clean_barcodes(&input.codes)?;
    let mut tx = state.db.begin().await?;
    lock_product(&mut tx, id).await?;
    add_codes(&mut tx, id, &codes).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Satu kode hanya boleh menunjuk ke satu produk, baik sebagai kode utama maupun barcode.
async fn add_codes(tx: &mut PgConnection, id: i64, codes: &[String]) -> Result<(), ApiError> {
    let taken: Option<String> = sqlx::query_scalar(
        "SELECT barcode::text FROM product_barcodes WHERE barcode = ANY($2) AND product_id <> $1
         UNION ALL
         SELECT code::text FROM products WHERE code = ANY($2) AND id <> $1 AND deleted_at IS NULL LIMIT 1",
    )
    .bind(id)
    .bind(codes)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some(code) = taken {
        return Err(ApiError::conflict(format!(
            "Barcode {code} sudah dipakai produk lain."
        )));
    }
    sqlx::query(
        "INSERT INTO product_barcodes (product_id, barcode, created_at, updated_at)
         SELECT $1, code, $3, $3 FROM unnest($2::text[]) AS code
         WHERE NOT EXISTS (SELECT 1 FROM product_barcodes b WHERE b.barcode = code)",
    )
    .bind(id)
    .bind(codes)
    .bind(now_local())
    .execute(tx)
    .await
    .map_err(ApiError::unique(BARCODE_TAKEN))?;
    Ok(())
}

pub async fn check_code_is_not_barcode(
    tx: &mut PgConnection,
    id: i64,
    code: &str,
) -> Result<(), ApiError> {
    let taken: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM product_barcodes b JOIN products p ON p.id = b.product_id
                        WHERE b.barcode = $2 AND b.product_id <> $1 AND p.deleted_at IS NULL)",
    )
    .bind(id)
    .bind(code)
    .fetch_one(tx)
    .await?;
    if taken {
        Err(ApiError::conflict(
            "Kode ini sudah menjadi barcode produk lain.",
        ))
    } else {
        Ok(())
    }
}

// ---------------------------------------------------------------- Stok

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum StockMode {
    Add,
    Set,
}

#[derive(Deserialize)]
pub struct StockInput {
    mode: StockMode,
    quantity: i32,
}

#[derive(Serialize)]
pub struct StockResult {
    stock: i32,
}

/// Tambah stok atau samakan dengan hasil hitung fisik. Stok dan batch selalu berubah bersama.
pub async fn adjust_stock(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<StockInput>,
) -> Result<Json<StockResult>, ApiError> {
    quantity(input.quantity, 0, "Jumlah stok")?;
    let mut tx = state.db.begin().await?;
    let purchase_price = lock_product(&mut tx, id).await?;
    let batches: Vec<(i64, i32)> = sqlx::query_as(
        "SELECT id, remaining_quantity FROM product_batches
         WHERE product_id = $1 AND remaining_quantity > 0 ORDER BY batch_date, id FOR UPDATE",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;
    let current: i32 = batches.iter().map(|(_, remaining)| remaining).sum();
    let target = match input.mode {
        StockMode::Add => current + input.quantity,
        StockMode::Set => input.quantity,
    };

    if target > current {
        insert_batch(&mut tx, id, target - current, purchase_price).await?;
    }
    let mut excess = (current - target).max(0);
    for (batch_id, remaining) in batches {
        if excess == 0 {
            break;
        }
        let reduce = excess.min(remaining);
        sqlx::query(
            "UPDATE product_batches SET remaining_quantity = remaining_quantity - $2, updated_at = $3
             WHERE id = $1",
        )
        .bind(batch_id)
        .bind(reduce)
        .bind(now_local())
        .execute(&mut *tx)
        .await?;
        excess -= reduce;
    }
    sqlx::query("UPDATE products SET stock = $2, updated_at = $3 WHERE id = $1")
        .bind(id)
        .bind(target)
        .bind(now_local())
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(StockResult { stock: target }))
}

/// Mengunci produk dan mengembalikan harga belinya.
async fn lock_product(tx: &mut PgConnection, id: i64) -> Result<Decimal, ApiError> {
    sqlx::query_scalar(
        "SELECT purchase_price FROM products WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(tx)
    .await?
    .ok_or(ApiError::NotFound)
}

pub async fn insert_batch(
    tx: &mut PgConnection,
    product_id: i64,
    amount: i32,
    purchase_price: Decimal,
) -> Result<(), ApiError> {
    let now = now_local();
    sqlx::query(
        "INSERT INTO product_batches (product_id, initial_quantity, remaining_quantity, purchase_price,
                                      batch_date, created_at, updated_at)
         VALUES ($1, $2, $2, $3, $4, $5, $5)",
    )
    .bind(product_id)
    .bind(amount)
    .bind(purchase_price)
    .bind(now.date())
    .bind(now)
    .execute(tx)
    .await?;
    Ok(())
}

// ---------------------------------------------------------------- Foto produk

pub async fn upload_image(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    bytes: Bytes,
) -> Result<StatusCode, ApiError> {
    if bytes.len() > MAX_IMAGE_BYTES {
        return Err(ApiError::invalid("Ukuran foto maksimal 2 MB."));
    }
    let extension = image_extension(&bytes)
        .ok_or(ApiError::invalid("Foto harus berupa JPG, PNG, atau WebP."))?;
    let path = format!(
        "products/{}.{extension}",
        hex::encode(rand::random::<[u8; 16]>())
    );
    let file = state.upload_dir.join(&path);
    let save = async {
        tokio::fs::create_dir_all(state.upload_dir.join("products")).await?;
        tokio::fs::write(&file, &bytes).await
    };
    save.await
        .map_err(|error| ApiError::Internal(error.into()))?;

    match replace_image(&state, id, Some(&path)).await {
        Ok(()) => Ok(StatusCode::NO_CONTENT),
        Err(error) => {
            let _ = tokio::fs::remove_file(file).await;
            Err(error)
        }
    }
}

pub async fn delete_image(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    replace_image(&state, id, None).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn replace_image(state: &AppState, id: i64, path: Option<&str>) -> Result<(), ApiError> {
    let mut tx = state.db.begin().await?;
    let old: Option<String> = sqlx::query_scalar(
        "SELECT image FROM products WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(ApiError::NotFound)?;
    sqlx::query("UPDATE products SET image = $2, updated_at = $3 WHERE id = $1")
        .bind(id)
        .bind(path)
        .bind(now_local())
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    if let Some(file) = old.and_then(|old| image_file(state, &old)) {
        let _ = tokio::fs::remove_file(file).await;
    }
    Ok(())
}

pub async fn show_image(
    _: CurrentUser,
    State(state): State<AppState>,
    Path(path): Path<String>,
) -> Result<([(HeaderName, &'static str); 3], Vec<u8>), ApiError> {
    let file = image_file(&state, &path).ok_or(ApiError::NotFound)?;
    let bytes = tokio::fs::read(file)
        .await
        .map_err(|_| ApiError::NotFound)?;
    let content_type = match image_extension(&bytes) {
        Some("png") => "image/png",
        Some("webp") => "image/webp",
        Some(_) => "image/jpeg",
        None => return Err(ApiError::NotFound),
    };
    let headers = [
        (header::CONTENT_TYPE, content_type),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::CACHE_CONTROL, "private, max-age=86400"),
    ];
    Ok((headers, bytes))
}

/// Hanya file langsung di dalam folder `products/` yang boleh dibaca atau dihapus.
fn image_file(state: &AppState, path: &str) -> Option<PathBuf> {
    let name = path.strip_prefix("products/")?;
    let safe = !name.starts_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
    (safe && !name.is_empty()).then(|| state.upload_dir.join("products").join(name))
}

fn image_extension(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0xFF, 0xD8, 0xFF, ..] => Some("jpg"),
        [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, ..] => Some("png"),
        [
            b'R',
            b'I',
            b'F',
            b'F',
            _,
            _,
            _,
            _,
            b'W',
            b'E',
            b'B',
            b'P',
            ..,
        ] => Some("webp"),
        _ => None,
    }
}

// ---------------------------------------------------------------- Jasa

#[derive(Deserialize)]
pub struct ServiceInput {
    name: String,
    price: Decimal,
    description: Option<String>,
    is_active: bool,
}

impl ServiceInput {
    fn validate(self) -> Result<Self, ApiError> {
        Ok(Self {
            name: required(&self.name, 255, "Nama jasa")?,
            price: money(self.price, "Harga")?,
            description: optional(&self.description, 1000, "Deskripsi")?,
            is_active: self.is_active,
        })
    }
}

pub async fn list_services(
    _: StockManager,
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<Page<ServiceRow>>, ApiError> {
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM services WHERE deleted_at IS NULL AND name ILIKE $1",
    )
    .bind(query.pattern())
    .fetch_one(&state.db)
    .await?;
    let items = sqlx::query_as(
        "SELECT id, name, price, description, is_active FROM services
         WHERE deleted_at IS NULL AND name ILIKE $1
         ORDER BY created_at DESC NULLS LAST, id DESC LIMIT $2 OFFSET $3",
    )
    .bind(query.pattern())
    .bind(PAGE_SIZE)
    .bind(query.offset())
    .fetch_all(&state.db)
    .await?;
    Ok(Json(query.wrap(items, total)))
}

pub async fn create_service(
    _: StockManager,
    State(state): State<AppState>,
    Body(input): Body<ServiceInput>,
) -> Result<(StatusCode, Json<Created>), ApiError> {
    let input = input.validate()?;
    let id = sqlx::query_scalar(
        "INSERT INTO services (name, price, description, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5) RETURNING id",
    )
    .bind(input.name)
    .bind(input.price)
    .bind(input.description)
    .bind(input.is_active)
    .bind(now_local())
    .fetch_one(&state.db)
    .await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

pub async fn update_service(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Body(input): Body<ServiceInput>,
) -> Result<StatusCode, ApiError> {
    let input = input.validate()?;
    let result = sqlx::query(
        "UPDATE services SET name = $2, price = $3, description = $4, is_active = $5, updated_at = $6
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(input.name)
    .bind(input.price)
    .bind(input.description)
    .bind(input.is_active)
    .bind(now_local())
    .execute(&state.db)
    .await?;
    changed(result.rows_affected())
}

pub async fn delete_service(
    _: StockManager,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, ApiError> {
    let result =
        sqlx::query("UPDATE services SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL")
            .bind(id)
            .bind(now_local())
            .execute(&state.db)
            .await?;
    changed(result.rows_affected())
}
