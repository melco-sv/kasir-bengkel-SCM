//! Barang yang ditambahkan cepat dari kasir, lalu dilengkapi pemilik.

mod common;

use axum::http::StatusCode;
use common::{Client, cart, stock, with};
use serde_json::{Value, json};
use sqlx::PgPool;
use uuid::Uuid;

fn item() -> Value {
    json!({ "name": "Kampas Rem X", "selling_price": "50000", "stock": 5 })
}

async fn add(client: &Client, body: Value) -> i64 {
    let reply = client.post("/api/products/quick", body).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    reply.body["id"].as_i64().unwrap()
}

fn details(purchase_price: &str) -> Value {
    json!({ "category_id": 1, "code": "KRX", "name": "Kampas Rem X", "unit": "set", "purchase_price": purchase_price,
            "selling_price": "50000", "minimum_stock": 2, "is_active": true })
}

async fn complete(client: &Client, id: i64, purchase_price: &str) {
    let reply = client
        .put(&format!("/api/products/{id}"), details(purchase_price))
        .await;
    assert_eq!(reply.status, StatusCode::NO_CONTENT, "{}", reply.body);
}

/// Menjual lalu mengembalikan rincian transaksinya.
async fn sell(client: &Client, body: Value) -> i64 {
    let reply = client.post("/api/sales", body).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    reply.body["id"].as_i64().unwrap()
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn cashier_adds_and_sells_then_owner_fills_in_the_cost(db: PgPool) {
    let cashier = Client::logged_in_as(db.clone(), "kasir@example.com").await;
    let owner = Client::logged_in(db.clone()).await;
    let reply = cashier.post("/api/products/quick", item()).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    let id = reply.body["id"].as_i64().unwrap();
    assert_eq!(reply.body["stock"], 5);
    assert_eq!(reply.body["code"], format!("BARU-{id}"));
    assert_eq!(stock(&db, id).await, 5);
    // Modal yang belum diketahui tidak ditampilkan sebagai Rp0, juga untuk pemilik.
    let catalog = owner.get("/api/catalog").await.body;
    let products = catalog["products"].as_array().unwrap();
    let listed = products.iter().find(|product| product["id"] == id).unwrap();
    assert!(listed["purchase_price"].is_null());

    let waiting = owner.get("/api/products?incomplete=true").await.body;
    assert_eq!(waiting["total"], 1);
    assert_eq!(waiting["items"][0]["added_by"], "Kasir");

    // Barang baru 2 x 50.000, Oli B 20.000 bermodal 10.000, servis 50.000, diskon 10.000, pajak 10%.
    let body = with(
        cart(
            json!([{ "type": "product", "id": id, "quantity": 2 }, { "type": "product", "id": 2, "quantity": 1 },
                   { "type": "service", "id": 1, "quantity": 1 }]),
            "176000.00",
        ),
        json!({ "discount_amount": 10000, "tax_percentage": 10 }),
    );
    let sale = format!("/api/sales/{}", sell(&cashier, body).await);
    let before = owner.get(&sale).await.body;
    assert_eq!(before["total_cogs"], "10000.00");

    complete(&owner, id, "30000").await;
    let after = owner.get(&sale).await.body;
    assert_eq!(after["total_cogs"], "70000.00");
    assert_eq!(after["gross_profit"], "90000.00");
    for key in [
        "total",
        "subtotal",
        "tax_amount",
        "amount_paid",
        "date",
        "invoice_number",
    ] {
        assert_eq!(after[key], before[key], "{key}");
    }
    assert_eq!(stock(&db, id).await, 3);
    let product = owner.get(&format!("/api/products/{id}")).await.body;
    assert_eq!(product["is_incomplete"], false);
    assert_eq!(product["category"], "Oli");
    let waiting = owner.get("/api/products?incomplete=true").await.body;
    assert_eq!(waiting["total"], 0);

    // Setelah lengkap, mengubah harga beli tidak lagi mengubah penjualan lama.
    complete(&owner, id, "45000").await;
    assert_eq!(owner.get(&sale).await.body["total_cogs"], "70000.00");
    // Penjualan berikutnya memakai modal yang sudah diisi.
    let next = sell(
        &cashier,
        cart(
            json!([{ "type": "product", "id": id, "quantity": 1 }]),
            "50000.00",
        ),
    )
    .await;
    let next = owner.get(&format!("/api/sales/{next}")).await.body;
    assert_eq!(next["total_cogs"], "30000.00");
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn returns_and_reports_follow_the_filled_in_cost(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let id = add(&owner, item()).await;
    let sale = sell(
        &owner,
        cart(
            json!([{ "type": "product", "id": id, "quantity": 4 }]),
            "200000.00",
        ),
    )
    .await;
    let line = owner.get(&format!("/api/sales/{sale}")).await.body["items"][0]["id"].clone();
    // Satu kembali ke rak, satu rusak.
    for restock in [true, false] {
        let body = json!({
            "request_key": Uuid::new_v4(), "reason": "Salah", "refund_method": "cash", "expected_total": "50000",
            "items": [{ "sale_item_id": line, "quantity": 1, "restock": restock }],
        });
        let reply = owner
            .post(&format!("/api/sales/{sale}/returns"), body)
            .await;
        assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    }
    assert_eq!(stock(&db, id).await, 2);

    complete(&owner, id, "30000").await;
    let returns: Vec<(String, String)> =
        sqlx::query_as("SELECT total_cogs::text, gross_profit::text FROM sale_returns ORDER BY id")
            .fetch_all(&db)
            .await
            .unwrap();
    let text = |cogs: &str, profit: &str| (cogs.to_owned(), profit.to_owned());
    assert_eq!(
        returns,
        [text("30000.00", "20000.00"), text("0.00", "50000.00")]
    );
    // Terjual bersih 2 x 50.000; modal 4 barang dikurangi 1 yang kembali.
    let today = owner.get("/api/dashboard").await.body["today"].clone();
    assert_eq!(today["revenue"], "100000.00");
    assert_eq!(today["profit"], "10000.00");
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn purchased_stock_keeps_its_own_cost(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let id = add(&owner, item()).await;
    let purchase = json!({
        "date": "2026-01-01", "supplier_id": 1,
        "items": [{ "product_id": id, "quantity": 1, "purchase_price": "20000" }],
    });
    let reply = owner.post("/api/purchases", purchase).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    // Batch pembelian bertanggal lebih tua, jadi terpakai lebih dulu.
    let sale = sell(
        &owner,
        cart(
            json!([{ "type": "product", "id": id, "quantity": 2 }]),
            "100000.00",
        ),
    )
    .await;
    complete(&owner, id, "30000").await;
    let sale = owner.get(&format!("/api/sales/{sale}")).await.body;
    assert_eq!(sale["total_cogs"], "50000.00");
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn selling_while_the_cost_is_filled_in_never_loses_the_cost(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let cashier = Client::logged_in_as(db.clone(), "kasir@example.com").await;
    let id = add(&owner, with(item(), json!({ "stock": 30 }))).await;
    let one = || {
        cart(
            json!([{ "type": "product", "id": id, "quantity": 1 }]),
            "50000.00",
        )
    };
    sell(&owner, one()).await;
    tokio::join!(
        sell(&cashier, one()),
        sell(&cashier, one()),
        complete(&owner, id, "30000"),
        sell(&cashier, one()),
        sell(&cashier, one()),
    );
    let costs: Vec<String> =
        sqlx::query_scalar("SELECT total_cogs::text FROM sales WHERE id > 100")
            .fetch_all(&db)
            .await
            .unwrap();
    assert_eq!(costs, vec!["30000.00"; 5]);
    assert_eq!(stock(&db, id).await, 25);
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn quick_products_are_checked(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let cashier = Client::logged_in_as(db.clone(), "kasir@example.com").await;
    let coded = with(item(), json!({ "code": "899123" }));
    let id = add(&cashier, coded).await;
    let code = json!({ "codes": ["899777"] });
    owner
        .post(&format!("/api/products/{id}/barcodes"), code)
        .await;

    for (changes, status) in [
        (json!({ "name": " " }), StatusCode::UNPROCESSABLE_ENTITY),
        (
            json!({ "selling_price": "0" }),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            json!({ "selling_price": "-1" }),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (json!({ "stock": 0 }), StatusCode::UNPROCESSABLE_ENTITY),
        (
            json!({ "category_id": 99 }),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (json!({ "name": "KAMPAS rem x" }), StatusCode::CONFLICT),
        (json!({ "code": "899123" }), StatusCode::CONFLICT),
        (json!({ "code": "899777" }), StatusCode::CONFLICT),
    ] {
        let body = with(with(item(), json!({ "name": "Lain" })), changes.clone());
        let reply = cashier.post("/api/products/quick", body).await;
        assert_eq!(reply.status, status, "{changes}: {}", reply.body);
    }
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM products WHERE is_incomplete")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(count, 1);

    // Kategori sementara tidak ditawarkan dan tidak bisa dipakai untuk melengkapi.
    let categories = owner.get("/api/categories").await.body;
    assert_eq!(categories.as_array().unwrap().len(), 1);
    let holding = owner.get(&format!("/api/products/{id}")).await.body["category_id"].clone();
    let body = with(details("30000"), json!({ "category_id": holding }));
    let uri = format!("/api/products/{id}");
    assert_eq!(
        owner.put(&uri, body).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(
        cashier.put(&uri, details("30000")).await.status,
        StatusCode::FORBIDDEN
    );
    let nobody = Client::new(db).post("/api/products/quick", item()).await;
    assert_eq!(nobody.status, StatusCode::UNAUTHORIZED);
}
