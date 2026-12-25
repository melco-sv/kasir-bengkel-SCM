//! Nomor invoice berurutan per hari: `INV-YYYYMMDD-0001` dan `PO-YYYYMMDD-0001`.

use chrono::NaiveDate;
use sqlx::PgConnection;

pub async fn next_sale(tx: &mut PgConnection, date: NaiveDate) -> Result<String, sqlx::Error> {
    let prefix = format!("INV-{}-", date.format("%Y%m%d"));
    lock(tx, &prefix).await?;
    let last: Option<i64> = sqlx::query_scalar(
        "SELECT max(substr(invoice_number, length($1) + 1)::bigint) FROM sales
         WHERE starts_with(invoice_number, $1) AND substr(invoice_number, length($1) + 1) ~ '^[0-9]{1,9}$'",
    )
    .bind(&prefix)
    .fetch_one(tx)
    .await?;
    Ok(format!("{prefix}{:04}", last.unwrap_or(0) + 1))
}

pub async fn next_purchase(tx: &mut PgConnection, date: NaiveDate) -> Result<String, sqlx::Error> {
    let prefix = format!("PO-{}-", date.format("%Y%m%d"));
    lock(tx, &prefix).await?;
    let last: Option<i64> = sqlx::query_scalar(
        "SELECT max(substr(invoice_number, length($1) + 1)::bigint) FROM purchases
         WHERE starts_with(invoice_number, $1) AND substr(invoice_number, length($1) + 1) ~ '^[0-9]{1,9}$'",
    )
    .bind(&prefix)
    .fetch_one(tx)
    .await?;
    Ok(format!("{prefix}{:04}", last.unwrap_or(0) + 1))
}

/// Transaksi lain menunggu sampai nomor ini tersimpan, sehingga tidak ada nomor kembar.
async fn lock(tx: &mut PgConnection, key: &str) -> Result<(), sqlx::Error> {
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))")
        .bind(key)
        .execute(tx)
        .await?;
    Ok(())
}
