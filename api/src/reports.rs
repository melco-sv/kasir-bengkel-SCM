use axum::{
    Json,
    extract::{Query, State},
};
use chrono::{Datelike, Days, Months, NaiveDate, NaiveDateTime};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use crate::{AppState, auth::CurrentUser, common::Page, error::ApiError, now_local};

const PAGE_SIZE: i64 = 20;
const MAX_RANGE_DAYS: i64 = 366;

// ---------------------------------------------------------------- Dashboard

#[derive(Serialize, FromRow)]
struct Today {
    transactions: i64,
    revenue: Decimal,
    profit: Decimal,
}

#[derive(Serialize, FromRow)]
struct DailySales {
    date: NaiveDate,
    transactions: i64,
    revenue: Decimal,
    profit: Decimal,
}

#[derive(Serialize, FromRow)]
struct TopItem {
    id: Option<i64>,
    name: String,
    quantity: i64,
    revenue: Decimal,
}

#[derive(Serialize, FromRow)]
struct LowStock {
    id: i64,
    name: String,
    category: String,
    stock: i32,
    minimum_stock: i32,
    unit: String,
}

#[derive(Serialize)]
pub struct Dashboard {
    today: Today,
    active_products: i64,
    active_services: i64,
    sales_chart: Vec<DailySales>,
    top_products: Vec<TopItem>,
    top_services: Vec<TopItem>,
    low_stock: Vec<LowStock>,
}

pub async fn dashboard(
    _: CurrentUser,
    State(state): State<AppState>,
) -> Result<Json<Dashboard>, ApiError> {
    let now = now_local();
    let today = now.date();
    let tomorrow = today + Days::new(1);

    let summary = sqlx::query_as(
        "SELECT count(*) AS transactions, coalesce(sum(total), 0) AS revenue,
                coalesce(sum(gross_profit), 0) AS profit
         FROM sales
         WHERE status = 'completed' AND deleted_at IS NULL AND date >= $1 AND date < $2",
    )
    .bind(today)
    .bind(tomorrow)
    .fetch_one(&state.db)
    .await?;

    let sales_chart = sqlx::query_as(
        "SELECT day::date AS date, count(s.id) AS transactions,
                coalesce(sum(s.total), 0) AS revenue, coalesce(sum(s.gross_profit), 0) AS profit
         FROM generate_series($1::date, $2::date, interval '1 day') AS day
         LEFT JOIN sales s ON s.date >= day AND s.date < day + interval '1 day'
              AND s.status = 'completed' AND s.deleted_at IS NULL
         GROUP BY day ORDER BY day",
    )
    .bind(today - Days::new(6))
    .bind(today)
    .fetch_all(&state.db)
    .await?;

    let (active_products, active_services) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM products WHERE is_active AND deleted_at IS NULL),
                (SELECT count(*) FROM services WHERE is_active AND deleted_at IS NULL)",
    )
    .fetch_one(&state.db)
    .await?;

    let low_stock = sqlx::query_as(
        "SELECT p.id, p.name, c.name AS category, p.stock, p.minimum_stock, p.unit
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.is_active AND p.deleted_at IS NULL AND p.stock <= p.minimum_stock
         ORDER BY p.stock, p.name LIMIT 10",
    )
    .fetch_all(&state.db)
    .await?;

    let since = now - Days::new(30);
    Ok(Json(Dashboard {
        today: summary,
        active_products,
        active_services,
        sales_chart,
        top_products: top_items(&state, "product", since).await?,
        top_services: top_items(&state, "service", since).await?,
        low_stock,
    }))
}

async fn top_items(
    state: &AppState,
    item_type: &str,
    since: NaiveDateTime,
) -> Result<Vec<TopItem>, ApiError> {
    Ok(sqlx::query_as(
        "SELECT coalesce(i.product_id, i.service_id) AS id, i.item_name AS name,
                sum(i.quantity) AS quantity, sum(i.subtotal) AS revenue
         FROM sale_items i JOIN sales s ON s.id = i.sale_id
         WHERE i.item_type = $1 AND s.date >= $2 AND s.status = 'completed' AND s.deleted_at IS NULL
         GROUP BY 1, 2 ORDER BY quantity DESC, name LIMIT 5",
    )
    .bind(item_type)
    .bind(since)
    .fetch_all(&state.db)
    .await?)
}

// ---------------------------------------------------------------- Penjualan

#[derive(Deserialize)]
pub struct SalesFilter {
    start_date: Option<String>,
    end_date: Option<String>,
    payment_method: Option<String>,
    page: Option<i64>,
}

#[derive(Serialize, FromRow)]
struct SalesSummary {
    transactions: i64,
    revenue: Decimal,
    cogs: Decimal,
    gross_profit: Decimal,
}

#[derive(Serialize, FromRow)]
struct SaleRow {
    id: i64,
    invoice_number: String,
    date: NaiveDateTime,
    customer: Option<String>,
    cashier: String,
    payment_method: String,
    total: Decimal,
    gross_profit: Decimal,
}

#[derive(Serialize)]
pub struct SalesReport {
    start_date: NaiveDate,
    end_date: NaiveDate,
    summary: SalesSummary,
    daily_chart: Vec<DailySales>,
    sales: Page<SaleRow>,
}

pub async fn sales(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(filter): Query<SalesFilter>,
) -> Result<Json<SalesReport>, ApiError> {
    let today = now_local().date();
    let (start_date, end_date) = date_range(
        &filter.start_date,
        &filter.end_date,
        month_start(today),
        today,
    )?;
    let method = filter.payment_method.filter(|method| !method.is_empty());
    if method
        .as_deref()
        .is_some_and(|method| !["cash", "qris", "debit"].contains(&method))
    {
        return Err(ApiError::invalid("Metode pembayaran tidak valid."));
    }
    let page = filter.page.unwrap_or(1).clamp(1, 1_000_000);
    let until = end_date + Days::new(1);

    let summary: SalesSummary = sqlx::query_as(
        "SELECT count(*) AS transactions, coalesce(sum(total), 0) AS revenue,
                coalesce(sum(total_cogs), 0) AS cogs, coalesce(sum(gross_profit), 0) AS gross_profit
         FROM sales
         WHERE status = 'completed' AND deleted_at IS NULL AND date >= $1 AND date < $2
           AND ($3::text IS NULL OR payment_method = $3)",
    )
    .bind(start_date)
    .bind(until)
    .bind(&method)
    .fetch_one(&state.db)
    .await?;

    let daily_chart = sqlx::query_as(
        "SELECT date::date AS date, count(*) AS transactions,
                sum(total) AS revenue, sum(gross_profit) AS profit
         FROM sales
         WHERE status = 'completed' AND deleted_at IS NULL AND date >= $1 AND date < $2
           AND ($3::text IS NULL OR payment_method = $3)
         GROUP BY 1 ORDER BY 1",
    )
    .bind(start_date)
    .bind(until)
    .bind(&method)
    .fetch_all(&state.db)
    .await?;

    let items = sqlx::query_as(
        "SELECT s.id, s.invoice_number, s.date, c.name AS customer, u.name AS cashier,
                s.payment_method, s.total, s.gross_profit
         FROM sales s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN customers c ON c.id = s.customer_id AND c.deleted_at IS NULL
         WHERE s.status = 'completed' AND s.deleted_at IS NULL AND s.date >= $1 AND s.date < $2
           AND ($3::text IS NULL OR s.payment_method = $3)
         ORDER BY s.date DESC, s.id DESC LIMIT $4 OFFSET $5",
    )
    .bind(start_date)
    .bind(until)
    .bind(&method)
    .bind(PAGE_SIZE)
    .bind((page - 1) * PAGE_SIZE)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(SalesReport {
        start_date,
        end_date,
        sales: Page {
            items,
            page,
            per_page: PAGE_SIZE,
            total: summary.transactions,
        },
        summary,
        daily_chart,
    }))
}

// ---------------------------------------------------------------- Laba rugi

#[derive(Deserialize)]
pub struct MonthFilter {
    month: Option<String>,
}

#[derive(Serialize, FromRow)]
struct ProfitLossSummary {
    transactions: i64,
    gross_sales: Decimal,
    discount: Decimal,
    tax: Decimal,
    net_sales: Decimal,
    cogs: Decimal,
    gross_profit: Decimal,
}

#[derive(Serialize, FromRow)]
struct RevenueByType {
    product_revenue: Decimal,
    product_cogs: Decimal,
    service_revenue: Decimal,
}

#[derive(Serialize)]
pub struct ProfitLoss {
    month: String,
    summary: ProfitLossSummary,
    breakdown: RevenueByType,
}

pub async fn profit_loss(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(filter): Query<MonthFilter>,
) -> Result<Json<ProfitLoss>, ApiError> {
    let start = match filter.month.as_deref().filter(|month| !month.is_empty()) {
        Some(month) => parse_date(&format!("{month}-01"))?,
        None => month_start(now_local().date()),
    };
    let until = start + Months::new(1);

    let summary = sqlx::query_as(
        "SELECT count(*) AS transactions, coalesce(sum(subtotal), 0) AS gross_sales,
                coalesce(sum(discount_amount), 0) AS discount, coalesce(sum(tax_amount), 0) AS tax,
                coalesce(sum(total), 0) AS net_sales, coalesce(sum(total_cogs), 0) AS cogs,
                coalesce(sum(gross_profit), 0) AS gross_profit
         FROM sales
         WHERE status = 'completed' AND deleted_at IS NULL AND date >= $1 AND date < $2",
    )
    .bind(start)
    .bind(until)
    .fetch_one(&state.db)
    .await?;

    let breakdown = sqlx::query_as(
        "SELECT coalesce(sum(i.subtotal) FILTER (WHERE i.item_type = 'product'), 0) AS product_revenue,
                coalesce(sum(i.cogs) FILTER (WHERE i.item_type = 'product'), 0) AS product_cogs,
                coalesce(sum(i.subtotal) FILTER (WHERE i.item_type = 'service'), 0) AS service_revenue
         FROM sale_items i JOIN sales s ON s.id = i.sale_id
         WHERE s.status = 'completed' AND s.deleted_at IS NULL AND s.date >= $1 AND s.date < $2",
    )
    .bind(start)
    .bind(until)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(ProfitLoss {
        month: start.format("%Y-%m").to_string(),
        summary,
        breakdown,
    }))
}

// ---------------------------------------------------------------- Stok

#[derive(Deserialize)]
pub struct StockFilter {
    category_id: Option<i64>,
    #[serde(default)]
    low_stock: bool,
    page: Option<i64>,
}

#[derive(Serialize, FromRow)]
struct StockSummary {
    products: i64,
    low_stock: i64,
    value: Decimal,
}

#[derive(Serialize, FromRow)]
struct StockRow {
    id: i64,
    code: String,
    name: String,
    category: String,
    unit: String,
    stock: i32,
    minimum_stock: i32,
    purchase_price: Decimal,
    selling_price: Decimal,
}

#[derive(Serialize)]
pub struct StockReport {
    summary: StockSummary,
    products: Page<StockRow>,
}

pub async fn stock(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(filter): Query<StockFilter>,
) -> Result<Json<StockReport>, ApiError> {
    let page = filter.page.unwrap_or(1).clamp(1, 1_000_000);

    let summary = sqlx::query_as(
        "SELECT count(*) AS products, count(*) FILTER (WHERE stock <= minimum_stock) AS low_stock,
                coalesce(sum(stock * purchase_price), 0) AS value
         FROM products WHERE is_active AND deleted_at IS NULL",
    )
    .fetch_one(&state.db)
    .await?;

    let total = sqlx::query_scalar(
        "SELECT count(*) FROM products
         WHERE is_active AND deleted_at IS NULL
           AND ($1::bigint IS NULL OR category_id = $1) AND (NOT $2 OR stock <= minimum_stock)",
    )
    .bind(filter.category_id)
    .bind(filter.low_stock)
    .fetch_one(&state.db)
    .await?;

    let items = sqlx::query_as(
        "SELECT p.id, p.code, p.name, c.name AS category, p.unit, p.stock, p.minimum_stock,
                p.purchase_price, p.selling_price
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.is_active AND p.deleted_at IS NULL
           AND ($1::bigint IS NULL OR p.category_id = $1) AND (NOT $2 OR p.stock <= p.minimum_stock)
         ORDER BY p.name, p.id LIMIT $3 OFFSET $4",
    )
    .bind(filter.category_id)
    .bind(filter.low_stock)
    .bind(PAGE_SIZE)
    .bind((page - 1) * PAGE_SIZE)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(StockReport {
        summary,
        products: Page {
            items,
            page,
            per_page: PAGE_SIZE,
            total,
        },
    }))
}

// ---------------------------------------------------------------- Arus kas

#[derive(Deserialize)]
pub struct RangeFilter {
    start_date: Option<String>,
    end_date: Option<String>,
}

#[derive(Serialize, FromRow)]
struct CashflowSummary {
    cash_in: Decimal,
    cash_out: Decimal,
    net: Decimal,
    gross_profit: Decimal,
    sales: i64,
    purchases: i64,
}

#[derive(Serialize, FromRow)]
struct CashflowDay {
    date: NaiveDate,
    cash_in: Decimal,
    cash_out: Decimal,
    net: Decimal,
}

#[derive(Serialize, FromRow)]
struct CashflowEntry {
    id: i64,
    direction: String,
    date: NaiveDateTime,
    reference: String,
    party: Option<String>,
    amount: Decimal,
    payment_method: Option<String>,
}

#[derive(Serialize)]
pub struct Cashflow {
    start_date: NaiveDate,
    end_date: NaiveDate,
    summary: CashflowSummary,
    chart: Vec<CashflowDay>,
    transactions: Vec<CashflowEntry>,
}

pub async fn cashflow(
    _: CurrentUser,
    State(state): State<AppState>,
    Query(filter): Query<RangeFilter>,
) -> Result<Json<Cashflow>, ApiError> {
    let first = month_start(now_local().date());
    let last = first + Months::new(1) - Days::new(1);
    let (start_date, end_date) = date_range(&filter.start_date, &filter.end_date, first, last)?;

    let summary = sqlx::query_as(
        "SELECT s.cash_in, p.cash_out, s.cash_in - p.cash_out AS net, s.gross_profit, s.sales, p.purchases
         FROM (SELECT coalesce(sum(total), 0) AS cash_in, coalesce(sum(gross_profit), 0) AS gross_profit,
                      count(*) AS sales
               FROM sales WHERE status = 'completed' AND deleted_at IS NULL
                 AND date >= $1 AND date < $2::date + 1) s,
              (SELECT coalesce(sum(total), 0) AS cash_out, count(*) AS purchases
               FROM purchases WHERE deleted_at IS NULL AND date BETWEEN $1 AND $2) p",
    )
    .bind(start_date)
    .bind(end_date)
    .fetch_one(&state.db)
    .await?;

    let chart = sqlx::query_as(
        "WITH masuk AS (SELECT date::date AS hari, sum(total) AS total FROM sales
                        WHERE status = 'completed' AND deleted_at IS NULL
                          AND date >= $1 AND date < $2::date + 1 GROUP BY 1),
              keluar AS (SELECT date AS hari, sum(total) AS total FROM purchases
                         WHERE deleted_at IS NULL AND date BETWEEN $1 AND $2 GROUP BY 1)
         SELECT d::date AS date, coalesce(masuk.total, 0) AS cash_in, coalesce(keluar.total, 0) AS cash_out,
                coalesce(masuk.total, 0) - coalesce(keluar.total, 0) AS net
         FROM generate_series($1::date, $2::date, interval '1 day') AS d
         LEFT JOIN masuk ON masuk.hari = d::date LEFT JOIN keluar ON keluar.hari = d::date
         ORDER BY d",
    )
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await?;

    let transactions = sqlx::query_as(
        "SELECT s.id, 'in' AS direction, s.date, s.invoice_number AS reference, c.name AS party,
                s.total AS amount, s.payment_method
         FROM sales s LEFT JOIN customers c ON c.id = s.customer_id AND c.deleted_at IS NULL
         WHERE s.status = 'completed' AND s.deleted_at IS NULL AND s.date >= $1 AND s.date < $2::date + 1
         UNION ALL
         SELECT p.id, 'out', p.date::timestamp, p.invoice_number, v.name, p.total, NULL
         FROM purchases p LEFT JOIN suppliers v ON v.id = p.supplier_id AND v.deleted_at IS NULL
         WHERE p.deleted_at IS NULL AND p.date BETWEEN $1 AND $2
         ORDER BY date DESC, direction, id DESC",
    )
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(Cashflow {
        start_date,
        end_date,
        summary,
        chart,
        transactions,
    }))
}

// ---------------------------------------------------------------- Tanggal

fn month_start(date: NaiveDate) -> NaiveDate {
    date.with_day(1).expect("setiap bulan punya tanggal 1")
}

pub fn parse_date(value: &str) -> Result<NaiveDate, ApiError> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .ok()
        .filter(|date| (2000..=2100).contains(&date.year()))
        .ok_or(ApiError::invalid("Tanggal tidak valid."))
}

fn date_range(
    start: &Option<String>,
    end: &Option<String>,
    default_start: NaiveDate,
    default_end: NaiveDate,
) -> Result<(NaiveDate, NaiveDate), ApiError> {
    let parse = |value: &Option<String>, default| match value.as_deref() {
        None | Some("") => Ok(default),
        Some(value) => parse_date(value),
    };
    let (start, end) = (parse(start, default_start)?, parse(end, default_end)?);
    if start > end {
        return Err(ApiError::invalid(
            "Tanggal awal harus sebelum tanggal akhir.",
        ));
    }
    if (end - start).num_days() >= MAX_RANGE_DAYS {
        return Err(ApiError::invalid("Rentang laporan maksimal satu tahun."));
    }
    Ok((start, end))
}
