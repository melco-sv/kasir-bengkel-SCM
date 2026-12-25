//! Kasir, stok, pembelian, dan data master.

mod common;

use axum::http::StatusCode;
use common::Client;
use serde_json::{Value, json};
use sqlx::PgPool;
use uuid::Uuid;

fn cart(items: Value, total: &str) -> Value {
    json!({
        "checkout_key": Uuid::new_v4(), "items": items, "payment_method": "qris", "expected_total": total,
    })
}

fn with(mut body: Value, changes: Value) -> Value {
    body.as_object_mut()
        .unwrap()
        .extend(changes.as_object().unwrap().clone());
    body
}

/// Stok produk dan jumlah sisa batch; keduanya harus selalu sama.
async fn stock(db: &PgPool, id: i64) -> i64 {
    let (stock, batches): (i32, i64) = sqlx::query_as(
        "SELECT stock, (SELECT coalesce(sum(remaining_quantity), 0) FROM product_batches WHERE product_id = p.id)
         FROM products p WHERE id = $1",
    )
    .bind(id)
    .fetch_one(db)
    .await
    .unwrap();
    assert_eq!(
        i64::from(stock),
        batches,
        "stok produk {id} tidak sama dengan batch"
    );
    batches
}

async fn count_sales(db: &PgPool) -> i64 {
    sqlx::query_scalar("SELECT count(*) FROM sales WHERE checkout_key IS NOT NULL")
        .fetch_one(db)
        .await
        .unwrap()
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn checkout_uses_oldest_batch_and_excludes_tax_from_profit(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let body = with(
        cart(
            json!([{ "type": "product", "id": 1, "quantity": 2 }, { "type": "service", "id": 1, "quantity": 1 }]),
            "244200.00",
        ),
        json!({
            "discount_amount": 30000, "tax_percentage": 11, "payment_method": "cash", "amount_paid": 250000,
            "customer_id": 1, "vehicle_id": 1,
        }),
    );
    let reply = client.post("/api/sales", body).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);

    let sale = client
        .get(&format!("/api/sales/{}", reply.body["id"]))
        .await
        .body;
    assert_eq!(sale["subtotal"], "250000.00");
    assert_eq!(sale["tax_amount"], "24200.00");
    assert_eq!(sale["total_cogs"], "110000.00");
    assert_eq!(sale["gross_profit"], "110000.00");
    assert_eq!(sale["change_amount"], "5800.00");
    assert_eq!(sale["vehicle"], "D 1 A");
    assert_eq!(sale["items"].as_array().unwrap().len(), 2);
    assert_eq!(stock(&db, 1).await, 0);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn oldest_batch_is_used_first(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let body = cart(
        json!([{ "type": "product", "id": 1, "quantity": 1 }]),
        "100000",
    );
    assert_eq!(
        client.post("/api/sales", body).await.status,
        StatusCode::CREATED
    );

    let left: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM product_batches WHERE product_id = 1 AND remaining_quantity > 0",
    )
    .fetch_all(&db)
    .await
    .unwrap();
    assert_eq!(left, [1]);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn negotiated_price_is_used(db: PgPool) {
    let client = Client::logged_in(db).await;
    let items = json!([{ "type": "product", "id": 2, "quantity": 2, "custom_price": 15000 }]);
    let reply = client.post("/api/sales", cart(items, "30000")).await;
    let sale = client
        .get(&format!("/api/sales/{}", reply.body["id"]))
        .await
        .body;
    assert_eq!(sale["items"][0]["unit_price"], "15000.00");
    assert_eq!(sale["gross_profit"], "10000.00");
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn rejected_checkouts_change_nothing(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let b = json!([{ "type": "product", "id": 2, "quantity": 1 }]);
    let cases = [
        ("kosong", cart(json!([]), "0")),
        (
            "stok kurang",
            cart(
                json!([{ "type": "product", "id": 2, "quantity": 10 }]),
                "200000",
            ),
        ),
        (
            "jumlah nol",
            cart(json!([{ "type": "product", "id": 2, "quantity": 0 }]), "0"),
        ),
        (
            "jumlah minus",
            cart(
                json!([{ "type": "product", "id": 2, "quantity": -1 }]),
                "-20000",
            ),
        ),
        (
            "produk dihapus",
            cart(
                json!([{ "type": "product", "id": 3, "quantity": 1 }]),
                "20000",
            ),
        ),
        ("harga berubah", cart(b.clone(), "19000")),
        (
            "harga minus",
            cart(
                json!([{ "type": "product", "id": 2, "quantity": 1, "custom_price": -5 }]),
                "-5",
            ),
        ),
        (
            "dobel",
            cart(
                json!([{ "type": "product", "id": 2, "quantity": 1 }, { "type": "product", "id": 2, "quantity": 1 }]),
                "40000",
            ),
        ),
        (
            "diskon minus",
            with(
                cart(b.clone(), "25000"),
                json!({ "discount_amount": -5000 }),
            ),
        ),
        (
            "pajak minus",
            with(cart(b.clone(), "18000"), json!({ "tax_percentage": -10 })),
        ),
        (
            "uang kurang",
            with(
                cart(b.clone(), "20000"),
                json!({ "payment_method": "cash", "amount_paid": 19999 }),
            ),
        ),
        (
            "metode salah",
            with(
                cart(b.clone(), "20000"),
                json!({ "payment_method": "utang" }),
            ),
        ),
        (
            "kendaraan orang lain",
            with(
                cart(b.clone(), "20000"),
                json!({ "customer_id": 2, "vehicle_id": 1 }),
            ),
        ),
        (
            "satu baris gagal",
            cart(
                json!([{ "type": "product", "id": 2, "quantity": 1 }, { "type": "product", "id": 1, "quantity": 3 }]),
                "320000",
            ),
        ),
    ];
    for (name, body) in cases {
        let reply = client.post("/api/sales", body).await;
        assert!(reply.status.is_client_error(), "{name}: {}", reply.status);
        assert!(reply.body["message"].is_string(), "{name}");
    }
    assert_eq!(count_sales(&db).await, 0);
    assert_eq!((stock(&db, 1).await, stock(&db, 2).await), (2, 9));
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn same_cart_sent_many_times_is_sold_once(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let body = cart(
        json!([{ "type": "product", "id": 1, "quantity": 2 }]),
        "200000",
    );
    let send = || client.post("/api/sales", body.clone());
    let (a, b, c, d) = tokio::join!(send(), send(), send(), send());

    for reply in [&b, &c, &d] {
        assert!(reply.status.is_success(), "{}", reply.body);
        assert_eq!(reply.body["id"], a.body["id"]);
    }
    assert_eq!(count_sales(&db).await, 1);
    assert_eq!(stock(&db, 1).await, 0);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn last_item_is_sold_to_one_cashier_only(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let send = || {
        client.post(
            "/api/sales",
            cart(
                json!([{ "type": "product", "id": 1, "quantity": 2 }]),
                "200000",
            ),
        )
    };
    let (a, b, c, d) = tokio::join!(send(), send(), send(), send());

    let sold = [a, b, c, d]
        .iter()
        .filter(|reply| reply.status == StatusCode::CREATED)
        .count();
    assert_eq!(sold, 1);
    assert_eq!(stock(&db, 1).await, 0);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn simultaneous_sales_get_different_invoices_without_deadlock(db: PgPool) {
    sqlx::query("UPDATE products SET stock = 50 WHERE id = 1")
        .execute(&db)
        .await
        .unwrap();
    sqlx::query(
        "UPDATE product_batches SET initial_quantity = 49, remaining_quantity = 49 WHERE id = 1",
    )
    .execute(&db)
    .await
    .unwrap();
    let client = Client::logged_in(db.clone()).await;
    let sell = |first: i64, second: i64| {
        client.post(
            "/api/sales",
            cart(json!([{ "type": "product", "id": first, "quantity": 1 }, { "type": "product", "id": second, "quantity": 1 }]), "120000"),
        )
    };
    let (a, b, c, d) = tokio::join!(sell(1, 2), sell(2, 1), sell(1, 2), sell(2, 1));
    for reply in [a, b, c, d] {
        assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    }
    let numbers: Vec<String> = sqlx::query_scalar(
        "SELECT right(invoice_number, 5) FROM sales WHERE checkout_key IS NOT NULL ORDER BY 1",
    )
    .fetch_all(&db)
    .await
    .unwrap();
    assert_eq!(numbers, ["-0001", "-0002", "-0003", "-0004"]);
    assert_eq!((stock(&db, 1).await, stock(&db, 2).await), (46, 5));
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn purchase_adds_batch_and_updates_price(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let body = json!({
        "date": "2026-03-05", "supplier_id": 1,
        "items": [{ "product_id": 2, "quantity": 3, "purchase_price": "12500.50" }],
    });
    let reply = client.post("/api/purchases", body.clone()).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);

    let purchase = client
        .get(&format!("/api/purchases/{}", reply.body["id"]))
        .await
        .body;
    assert_eq!(purchase["total"], "37501.50");
    assert!(
        purchase["invoice_number"]
            .as_str()
            .unwrap()
            .ends_with("-0001")
    );
    assert_eq!(stock(&db, 2).await, 12);
    let product = client.get("/api/products/2").await.body;
    assert_eq!(product["purchase_price"], "12500.50");

    let duplicate = with(
        body.clone(),
        json!({ "invoice_number": purchase["invoice_number"] }),
    );
    assert_eq!(
        client.post("/api/purchases", duplicate).await.status,
        StatusCode::CONFLICT
    );
    let deleted = with(
        body,
        json!({ "items": [{ "product_id": 3, "quantity": 1, "purchase_price": 1 }] }),
    );
    assert_eq!(
        client.post("/api/purchases", deleted).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(stock(&db, 2).await, 12);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn stock_adjustment_keeps_batches_in_sync(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    for (mode, quantity, expected) in [("add", 3, 5), ("set", 20, 20), ("set", 4, 4), ("set", 0, 0)]
    {
        let reply = client
            .post(
                "/api/products/1/stock",
                json!({ "mode": mode, "quantity": quantity }),
            )
            .await;
        assert_eq!(reply.body["stock"], expected);
        assert_eq!(stock(&db, 1).await, expected);
    }
    let reply = client
        .post(
            "/api/products/1/stock",
            json!({ "mode": "set", "quantity": -1 }),
        )
        .await;
    assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn products_and_barcodes_stay_unique(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let input = json!({
        "category_id": 1, "code": "NEW", "name": "Busi", "unit": "pcs", "purchase_price": 5000, "selling_price": 9000,
        "minimum_stock": 1, "is_active": true, "stock": 4, "barcodes": ["111", " 222 ", "111", ""],
    });
    let reply = client.post("/api/products", input.clone()).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    let id = reply.body["id"].as_i64().unwrap();
    assert_eq!(stock(&db, id).await, 4);
    assert_eq!(
        client.get(&format!("/api/products/{id}")).await.body["barcodes"],
        json!(["111", "222"])
    );

    assert_eq!(
        client.post("/api/products", input.clone()).await.status,
        StatusCode::CONFLICT
    );
    for codes in [json!(["111"]), json!(["A"])] {
        let reply = client
            .post("/api/products/2/barcodes", json!({ "codes": codes }))
            .await;
        assert_eq!(reply.status, StatusCode::CONFLICT);
    }
    let as_code = with(input.clone(), json!({ "code": "222", "barcodes": [] }));
    assert_eq!(
        client.post("/api/products", as_code).await.status,
        StatusCode::CONFLICT
    );

    let update = with(
        input,
        json!({ "name": "Busi Baru", "barcodes": ["222", "333"], "stock": 99 }),
    );
    let uri = format!("/api/products/{id}");
    assert_eq!(
        client.put(&uri, update).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        client.get(&uri).await.body["barcodes"],
        json!(["222", "333"])
    );
    assert_eq!(stock(&db, id).await, 4);

    assert_eq!(client.delete(&uri).await.status, StatusCode::NO_CONTENT);
    assert_eq!(client.get(&uri).await.status, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn catalog_lists_only_sellable_products(db: PgPool) {
    let catalog = Client::logged_in(db).await.get("/api/catalog").await.body;
    assert_eq!(catalog["products"].as_array().unwrap().len(), 2);
    assert_eq!(catalog["products"][0]["selling_price"], "100000.00");
    assert_eq!(catalog["services"][0]["name"], "Servis");
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn customers_vehicles_suppliers_and_services_can_be_managed(db: PgPool) {
    let client = Client::logged_in(db).await;

    let found = client.get("/api/customers?search=budi").await.body;
    assert_eq!(
        (&found["total"], &found["items"][0]["vehicles"]),
        (&json!(1), &json!(1))
    );
    assert_eq!(
        client.get("/api/customers?search=%25").await.body["total"],
        0
    );
    let taken = json!({ "plate_number": "d 1 a", "brand": "Honda", "model": "Vario" });
    assert_eq!(
        client.post("/api/customers/2/vehicles", taken).await.status,
        StatusCode::CONFLICT
    );
    let vehicle =
        json!({ "plate_number": "D 2 B", "brand": "Yamaha", "model": "Mio", "year": 2020 });
    assert_eq!(
        client
            .post("/api/customers/2/vehicles", vehicle.clone())
            .await
            .status,
        StatusCode::CREATED
    );
    assert_eq!(
        client
            .post("/api/customers/99/vehicles", vehicle)
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        client.get("/api/customers/2").await.body["vehicle_list"][0]["year"],
        2020
    );

    for (path, valid, invalid) in [
        (
            "customers",
            json!({ "name": "Citra" }),
            json!({ "name": " " }),
        ),
        (
            "suppliers",
            json!({ "name": "Astra", "email": "a@b.co" }),
            json!({ "name": "Astra", "email": "salah" }),
        ),
        (
            "services",
            json!({ "name": "Tune up", "price": "50000", "is_active": true }),
            json!({ "name": "X", "price": -1, "is_active": true }),
        ),
    ] {
        let list = format!("/api/{path}");
        assert_eq!(
            client.post(&list, invalid).await.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{path}"
        );
        let reply = client.post(&list, valid.clone()).await;
        assert_eq!(reply.status, StatusCode::CREATED, "{path}: {}", reply.body);
        let item = format!("{list}/{}", reply.body["id"]);
        assert_eq!(
            client.put(&item, valid).await.status,
            StatusCode::NO_CONTENT,
            "{path}"
        );
        assert_eq!(
            client.delete(&item).await.status,
            StatusCode::NO_CONTENT,
            "{path}"
        );
        assert_eq!(
            client.delete(&item).await.status,
            StatusCode::NOT_FOUND,
            "{path}"
        );
    }
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn users_can_be_added_and_change_their_password(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let other_session = Client::logged_in(db.clone()).await;
    let short = json!({ "name": "Kasir", "email": "kasir@example.com", "password": "pendek" });
    assert_eq!(
        client.post("/api/users", short).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    let user = json!({ "name": "Kasir", "email": "Kasir@example.com", "password": "password-uji" });
    assert_eq!(
        client.post("/api/users", user.clone()).await.status,
        StatusCode::CREATED
    );
    assert_eq!(
        client.post("/api/users", user).await.status,
        StatusCode::CONFLICT
    );
    assert_eq!(
        Client::new(db.clone())
            .login("kasir@example.com", "password-uji")
            .await
            .status,
        StatusCode::OK
    );

    let wrong = json!({ "current_password": "salah", "password": "password-baru" });
    assert_eq!(
        client.put("/api/me/password", wrong).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    let right = json!({ "current_password": "rahasia-uji", "password": "password-baru" });
    assert_eq!(
        client.put("/api/me/password", right).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(client.get("/api/me").await.status, StatusCode::OK);
    assert_eq!(
        other_session.get("/api/me").await.status,
        StatusCode::UNAUTHORIZED
    );

    let hash: String = sqlx::query_scalar("SELECT password FROM users WHERE id = 1")
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(hash.starts_with("$2y$"));
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn image_paths_cannot_leave_the_upload_folder(db: PgPool) {
    let client = Client::logged_in(db).await;
    for path in [
        "products/..%2F..%2FCargo.toml",
        "products/..",
        "../.env",
        "products/.env",
        "lain/a.png",
    ] {
        assert_eq!(
            client.get(&format!("/api/images/{path}")).await.status,
            StatusCode::NOT_FOUND,
            "{path}"
        );
    }
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn new_endpoints_require_login(db: PgPool) {
    let guest = Client::new(db);
    for uri in [
        "catalog",
        "categories",
        "products",
        "products/1",
        "services",
        "customers",
        "customers/1",
        "suppliers",
        "purchases",
        "purchases/1",
        "sales/1",
        "users",
        "images/products/a.png",
    ] {
        assert_eq!(
            guest.get(&format!("/api/{uri}")).await.status,
            StatusCode::UNAUTHORIZED,
            "{uri}"
        );
    }
    for uri in [
        "products",
        "products/1/stock",
        "products/1/barcodes",
        "services",
        "customers",
        "customers/1/vehicles",
        "suppliers",
        "purchases",
        "sales",
        "users",
    ] {
        assert_eq!(
            guest.post(&format!("/api/{uri}"), json!({})).await.status,
            StatusCode::UNAUTHORIZED,
            "{uri}"
        );
    }
    for uri in [
        "products/1",
        "services/1",
        "customers/1",
        "vehicles/1",
        "suppliers/1",
        "products/1/image",
    ] {
        assert_eq!(
            guest.delete(&format!("/api/{uri}")).await.status,
            StatusCode::UNAUTHORIZED,
            "{uri}"
        );
    }
}
