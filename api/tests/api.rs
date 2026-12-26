//! Login dan laporan. Jalankan dengan DATABASE_URL yang menunjuk ke server PostgreSQL uji.
//! Setiap test memakai database baru yang dibuat otomatis.

mod common;

use axum::http::StatusCode;
use common::{Client, ORIGIN};
use serde_json::json;
use sqlx::PgPool;

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn login_accepts_laravel_password_and_sets_safe_cookie(db: PgPool) {
    let reply = Client::new(db.clone())
        .login(" PEMILIK@example.com", "rahasia-uji")
        .await;

    assert_eq!(reply.status, StatusCode::OK);
    assert_eq!(reply.body["name"], "Pemilik");
    assert!(reply.body.get("password").is_none());
    let cookie = reply.cookie.unwrap();
    assert!(cookie.contains("HttpOnly") && cookie.contains("SameSite=Lax"));

    let token = cookie.split(['=', ';']).nth(1).unwrap();
    let stored: String = sqlx::query_scalar("SELECT token_hash FROM api_sessions")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_ne!(stored, token);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn wrong_password_and_unknown_email_look_the_same(db: PgPool) {
    let client = Client::new(db);
    let wrong = client.login("pemilik@example.com", "salah").await;
    let unknown = client.login("tidakada@example.com", "salah").await;

    assert_eq!(wrong.status, StatusCode::UNAUTHORIZED);
    assert_eq!(unknown.status, StatusCode::UNAUTHORIZED);
    assert_eq!(wrong.body, unknown.body);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn login_is_blocked_after_five_failures(db: PgPool) {
    let client = Client::new(db);
    for _ in 0..5 {
        client.login("pemilik@example.com", "salah").await;
    }
    let reply = client.login("pemilik@example.com", "rahasia-uji").await;
    assert_eq!(reply.status, StatusCode::TOO_MANY_REQUESTS);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn every_report_requires_login(db: PgPool) {
    let mut client = Client::new(db);
    let uris = [
        "/api/me",
        "/api/dashboard",
        "/api/reports/sales",
        "/api/reports/profit-loss",
        "/api/reports/stock",
        "/api/reports/cashflow",
    ];
    for cookie in [None, Some("scm_session=palsu".to_owned())] {
        client.cookie = cookie;
        for uri in uris {
            assert_eq!(
                client.get(uri).await.status,
                StatusCode::UNAUTHORIZED,
                "{uri}"
            );
        }
    }
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn session_ends_on_logout_and_on_expiry(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    assert_eq!(client.get("/api/me").await.status, StatusCode::OK);
    let reply = client.send("POST", "/api/logout", ORIGIN, None).await;
    assert_eq!(reply.status, StatusCode::NO_CONTENT);
    assert_eq!(client.get("/api/me").await.status, StatusCode::UNAUTHORIZED);

    let client = Client::logged_in(db.clone()).await;
    sqlx::query("UPDATE api_sessions SET expires_at = now() - interval '1 second'")
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(client.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn writes_from_other_sites_are_rejected(db: PgPool) {
    let client = Client::logged_in(db).await;
    let reply = client
        .send("POST", "/api/logout", "https://situs-lain.example", None)
        .await;
    assert_eq!(reply.status, StatusCode::FORBIDDEN);
    assert_eq!(client.get("/api/me").await.status, StatusCode::OK);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn profit_loss_covers_whole_month_and_skips_cancelled_sales(db: PgPool) {
    let reply = Client::logged_in(db)
        .await
        .get("/api/reports/profit-loss?month=2026-03")
        .await;

    assert_eq!(
        reply.body["summary"],
        json!({
            "transactions": 2, "gross_sales": "150000.00", "discount": "30000.00", "tax": "5000.00",
            "net_sales": "125000.00", "cogs": "60000.00", "gross_profit": "60000.00", "refunded": "0",
        })
    );
    assert_eq!(
        reply.body["breakdown"],
        json!({
            "product_revenue": "100000.00", "product_cogs": "60000.00", "service_revenue": "50000.00",
        })
    );
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn sales_report_filters_by_date_and_payment_method(db: PgPool) {
    let client = Client::logged_in(db).await;
    let range = "/api/reports/sales?start_date=2026-03-01&end_date=2026-03-31";

    let all = client.get(range).await.body;
    assert_eq!(all["summary"]["revenue"], "125000.00");
    assert_eq!(all["sales"]["total"], 2);
    assert_eq!(all["sales"]["items"][0]["invoice_number"], "INV-2");
    assert_eq!(all["daily_chart"].as_array().unwrap().len(), 2);

    let qris = client
        .get(&format!("{range}&payment_method=qris"))
        .await
        .body;
    assert_eq!(qris["summary"]["revenue"], "55000.00");
    assert_eq!(qris["sales"]["total"], 1);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn stock_report_ignores_deleted_products(db: PgPool) {
    let client = Client::logged_in(db).await;

    let all = client.get("/api/reports/stock").await.body;
    assert_eq!(
        all["summary"],
        json!({ "products": 2, "low_stock": 1, "value": "210000.00" })
    );
    let low = client.get("/api/reports/stock?low_stock=true").await.body;
    assert_eq!(low["products"]["total"], 1);
    assert_eq!(low["products"]["items"][0]["name"], "Oli A");
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn cashflow_subtracts_purchases(db: PgPool) {
    let uri = "/api/reports/cashflow?start_date=2026-03-01&end_date=2026-03-31";
    let body = Client::logged_in(db).await.get(uri).await.body;

    assert_eq!(body["summary"]["cash_in"], "125000.00");
    assert_eq!(body["summary"]["cash_out"], "40000.00");
    assert_eq!(body["summary"]["net"], "85000.00");
    assert_eq!(body["chart"].as_array().unwrap().len(), 31);
    assert_eq!(body["chart"][30]["net"], "15000.00");
    assert_eq!(body["transactions"].as_array().unwrap().len(), 3);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn dashboard_counts_todays_sales(db: PgPool) {
    sqlx::query("UPDATE sales SET date = now() AT TIME ZONE 'Asia/Jakarta' WHERE id IN (1, 4)")
        .execute(&db)
        .await
        .unwrap();
    let body = Client::logged_in(db).await.get("/api/dashboard").await.body;

    assert_eq!(
        body["today"],
        json!({ "transactions": 1, "revenue": "70000.00", "profit": "10000.00" })
    );
    assert_eq!(body["sales_chart"].as_array().unwrap().len(), 7);
    assert_eq!(body["sales_chart"][6]["revenue"], "70000.00");
    assert_eq!(body["top_products"][0]["quantity"], 1);
    assert_eq!(body["low_stock"][0]["name"], "Oli A");
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn invalid_filters_are_rejected(db: PgPool) {
    let client = Client::logged_in(db).await;
    for query in [
        "sales?start_date=kemarin",
        "sales?start_date=2026-03-02&end_date=2026-03-01",
        "sales?payment_method=utang",
        "cashflow?start_date=2020-01-01&end_date=2026-01-01",
        "profit-loss?month=2026-13",
    ] {
        let reply = client.get(&format!("/api/reports/{query}")).await;
        assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY, "{query}");
    }
}
