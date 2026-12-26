//! Hak akses pemilik dan kasir, pengelolaan pengguna, dan status cadangan.

mod common;

use axum::http::StatusCode;
use common::{Client, cart};
use serde_json::{Value, json};
use sqlx::PgPool;

const CASHIER: &str = "kasir@example.com";

async fn allow(db: &PgPool, column: &'static str) {
    let query = match column {
        "stock" => "UPDATE users SET can_manage_stock = true WHERE id = 2",
        "reports" => "UPDATE users SET can_view_reports = true WHERE id = 2",
        _ => "UPDATE users SET can_refund = true WHERE id = 2",
    };
    sqlx::query(query).execute(db).await.unwrap();
}

fn access(role: &str, is_active: bool) -> Value {
    json!({ "name": "Nama", "role": role, "is_active": is_active })
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn cashier_without_permissions_can_only_sell(db: PgPool) {
    let cashier = Client::logged_in_as(db.clone(), CASHIER).await;
    for (method, uri) in [
        ("GET", "dashboard"),
        ("GET", "reports/sales"),
        ("GET", "reports/profit-loss"),
        ("GET", "reports/cashflow"),
        ("GET", "reports/stock"),
        ("GET", "products"),
        ("GET", "products/1"),
        ("GET", "services"),
        ("GET", "suppliers"),
        ("GET", "purchases"),
        ("GET", "purchases/1"),
        ("GET", "users"),
        ("GET", "backup"),
        ("POST", "products"),
        ("POST", "products/1/stock"),
        ("POST", "products/1/barcodes"),
        ("POST", "services"),
        ("POST", "suppliers"),
        ("POST", "purchases"),
        ("POST", "users"),
        ("POST", "sales/1/cancel"),
        ("POST", "sales/1/returns"),
        ("PUT", "products/1"),
        ("PUT", "products/1/image"),
        ("PUT", "services/1"),
        ("PUT", "suppliers/1"),
        ("PUT", "users/1"),
        ("PUT", "users/1/password"),
        ("DELETE", "products/1"),
        ("DELETE", "products/1/image"),
        ("DELETE", "services/1"),
        ("DELETE", "suppliers/1"),
        ("DELETE", "customers/1"),
        ("DELETE", "vehicles/1"),
    ] {
        let body = (method != "GET").then(|| json!({}));
        let reply = cashier
            .send(method, &format!("/api/{uri}"), common::ORIGIN, body)
            .await;
        assert_eq!(reply.status, StatusCode::FORBIDDEN, "{method} {uri}");
    }

    for uri in [
        "me",
        "catalog",
        "categories",
        "customers",
        "customers/1",
        "sales",
        "sales/1",
    ] {
        let reply = cashier.get(&format!("/api/{uri}")).await;
        assert_eq!(reply.status, StatusCode::OK, "{uri}");
    }
    let items = json!([{ "type": "product", "id": 1, "quantity": 1 }]);
    let sale = cashier.post("/api/sales", cart(items, "100000")).await;
    assert_eq!(sale.status, StatusCode::CREATED);
    let customer = json!({ "name": "Baru" });
    assert_eq!(
        cashier.post("/api/customers", customer).await.status,
        StatusCode::CREATED
    );
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn cost_and_profit_are_hidden_from_cashier(db: PgPool) {
    sqlx::query("UPDATE products SET image = 'products/a.jpg' WHERE id = 1")
        .execute(&db)
        .await
        .unwrap();
    let cashier = Client::logged_in_as(db.clone(), CASHIER).await;
    let catalog = cashier.get("/api/catalog").await.body;
    assert!(catalog["products"][0]["purchase_price"].is_null());
    assert_eq!(catalog["products"][0]["image"], "products/a.jpg");
    assert!(catalog["products"][1]["image"].is_null());
    assert_eq!(catalog["products"][0]["selling_price"], "100000.00");
    let sale = cashier.get("/api/sales/1").await.body;
    for value in [
        &sale["gross_profit"],
        &sale["total_cogs"],
        &sale["items"][0]["cogs"],
    ] {
        assert!(value.is_null());
    }
    assert_eq!(sale["total"], "70000.00");
    assert_eq!(sale["can_cancel"], false);
    assert_eq!(sale["can_return"], false);

    let owner = Client::logged_in(db).await;
    let catalog = owner.get("/api/catalog").await.body;
    assert_eq!(catalog["products"][0]["purchase_price"], "60000.00");
    let sale = owner.get("/api/sales/1").await.body;
    assert_eq!(sale["gross_profit"], "10000.00");
    assert_eq!(sale["items"][0]["cogs"], "60000.00");
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn each_permission_opens_only_its_own_menus(db: PgPool) {
    let cashier = Client::logged_in_as(db.clone(), CASHIER).await;
    let status = async |uri: &str| cashier.get(uri).await.status;

    allow(&db, "stock").await;
    assert_eq!(status("/api/products").await, StatusCode::OK);
    assert_eq!(status("/api/reports/stock").await, StatusCode::OK);
    assert_eq!(status("/api/dashboard").await, StatusCode::FORBIDDEN);

    allow(&db, "reports").await;
    assert_eq!(status("/api/dashboard").await, StatusCode::OK);
    assert_eq!(status("/api/reports/cashflow").await, StatusCode::OK);
    assert_eq!(status("/api/users").await, StatusCode::FORBIDDEN);

    let cancel = json!({ "reason": "uji" });
    let reply = cashier.post("/api/sales/1/cancel", cancel.clone()).await;
    assert_eq!(reply.status, StatusCode::FORBIDDEN);
    allow(&db, "refund").await;
    let reply = cashier.post("/api/sales/1/cancel", cancel).await;
    assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn owner_manages_users_but_cannot_lock_themselves_out(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let cashier = Client::logged_in_as(db.clone(), CASHIER).await;

    for input in [access("kasir", true), access("pemilik", false)] {
        let reply = owner.put("/api/users/1", input).await;
        assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY);
    }
    let reply = owner.put("/api/users/2", access("admin", true)).await;
    assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY);
    let reply = owner.put("/api/users/999", access("kasir", true)).await;
    assert_eq!(reply.status, StatusCode::NOT_FOUND);

    let granted = json!({ "name": "Kasir Dua", "role": "kasir", "is_active": true, "can_view_reports": true });
    let reply = owner.put("/api/users/2", granted).await;
    assert_eq!(reply.status, StatusCode::NO_CONTENT);
    let me = cashier.get("/api/me").await.body;
    assert_eq!(me["name"], "Kasir Dua");
    assert_eq!(me["can_view_reports"], true);
    assert_eq!(me["can_manage_stock"], false);

    // Password baru dari pemilik mengakhiri session lama.
    let reply = owner
        .put(
            "/api/users/2/password",
            json!({ "password": "password-baru" }),
        )
        .await;
    assert_eq!(reply.status, StatusCode::NO_CONTENT);
    assert_eq!(
        cashier.get("/api/me").await.status,
        StatusCode::UNAUTHORIZED
    );
    let login = cashier.login(CASHIER, "password-baru").await;
    assert_eq!(login.status, StatusCode::OK);

    let reply = owner.put("/api/users/2", access("kasir", false)).await;
    assert_eq!(reply.status, StatusCode::NO_CONTENT);
    let login = cashier.login(CASHIER, "password-baru").await;
    assert_eq!(login.status, StatusCode::FORBIDDEN);
    let wrong = cashier.login(CASHIER, "salah").await;
    assert_eq!(wrong.status, StatusCode::UNAUTHORIZED);
    let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM api_sessions WHERE user_id = 2")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(sessions, 0);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn two_owners_cannot_remove_each_other(db: PgPool) {
    sqlx::query("UPDATE users SET role = 'pemilik' WHERE id = 2")
        .execute(&db)
        .await
        .unwrap();
    let first = Client::logged_in(db.clone()).await;
    let second = Client::logged_in_as(db.clone(), CASHIER).await;
    let (a, b) = tokio::join!(
        first.put("/api/users/2", access("kasir", true)),
        second.put("/api/users/1", access("kasir", true)),
    );
    let done = [a.status, b.status]
        .iter()
        .filter(|status| **status == StatusCode::NO_CONTENT)
        .count();
    assert_eq!(done, 1);
    let owners: i64 = sqlx::query_scalar("SELECT count(*) FROM users WHERE role = 'pemilik'")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(owners, 1);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn backup_status_warns_when_missing_or_old(db: PgPool) {
    let owner = Client::logged_in(db).await;
    let folder = std::env::temp_dir().join("scm-api-test/cadangan");
    std::fs::create_dir_all(&folder).unwrap();
    let file = folder.join("status.json");
    let _ = std::fs::remove_file(&file);
    let status = owner.get("/api/backup").await.body;
    assert_eq!(status["backup_late"], true);
    assert!(status["last_backup"].is_null());

    let now = chrono::Utc::now().naive_utc() + chrono::Duration::hours(7);
    let recent = now.format("%Y-%m-%dT%H:%M:%S").to_string();
    let content = json!({ "last_backup": recent, "last_copy": "2026-01-01T17:00:00", "copies": [], "error": null });
    std::fs::write(&file, content.to_string()).unwrap();
    let status = owner.get("/api/backup").await.body;
    assert_eq!(status["backup_late"], false);
    assert_eq!(status["copy_late"], true);
    assert_eq!(status["last_backup"], recent);
}
