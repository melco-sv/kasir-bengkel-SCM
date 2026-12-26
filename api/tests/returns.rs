//! Pembatalan dan retur: stok, modal, uang kembali, dan laporan.

mod common;

use axum::http::StatusCode;
use common::{Client, cart, stock, with};
use rust_decimal::Decimal;
use serde_json::{Value, json};
use sqlx::PgPool;
use uuid::Uuid;

/// Menjual dan mengembalikan id transaksi beserta id barisnya, produk lebih dulu.
async fn sell(client: &Client, body: Value) -> (i64, Vec<i64>) {
    let reply = client.post("/api/sales", body).await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    let id = reply.body["id"].as_i64().unwrap();
    let sale = client.get(&format!("/api/sales/{id}")).await.body;
    let items = sale["items"].as_array().unwrap();
    (
        id,
        items
            .iter()
            .map(|item| item["id"].as_i64().unwrap())
            .collect(),
    )
}

/// Dua Oli A dan satu servis, diskon 30.000, pajak 11%: dibayar 244.200.
fn oil_and_service() -> Value {
    with(
        cart(
            json!([{ "type": "product", "id": 1, "quantity": 2 }, { "type": "service", "id": 1, "quantity": 1 }]),
            "244200.00",
        ),
        json!({ "discount_amount": 30000, "tax_percentage": 11 }),
    )
}

fn form(items: Value, expected: Option<&str>) -> Value {
    json!({
        "request_key": Uuid::new_v4(), "items": items, "reason": "Salah beli", "refund_method": "cash",
        "expected_total": expected,
    })
}

fn line(id: i64, quantity: i32, restock: bool) -> Value {
    json!({ "sale_item_id": id, "quantity": quantity, "restock": restock })
}

async fn refund(client: &Client, sale: i64, items: Value) -> Decimal {
    let uri = format!("/api/sales/{sale}/returns");
    let preview = client.post(&uri, form(items.clone(), None)).await;
    assert_eq!(preview.status, StatusCode::OK, "{}", preview.body);
    assert!(preview.body["id"].is_null());
    let total = preview.body["total"].as_str().unwrap();
    let saved = client.post(&uri, form(items, Some(total))).await;
    assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.body);
    total.parse().unwrap()
}

async fn batches(db: &PgPool, product: i64) -> Vec<(i64, i32)> {
    sqlx::query_as(
        "SELECT id, remaining_quantity FROM product_batches WHERE product_id = $1 ORDER BY id",
    )
    .bind(product)
    .fetch_all(db)
    .await
    .unwrap()
}

fn money(value: &Value) -> Decimal {
    value.as_str().unwrap().parse().unwrap()
}

async fn today(client: &Client) -> Value {
    client.get("/api/dashboard").await.body["today"].clone()
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn cancelling_restores_batches_and_leaves_reports(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let before = batches(&db, 1).await;
    let (id, items) = sell(&client, oil_and_service()).await;
    assert_eq!(stock(&db, 1).await, 0);
    assert_eq!(
        client.get(&format!("/api/sales/{id}")).await.body["can_cancel"],
        true
    );

    let uri = format!("/api/sales/{id}/cancel");
    let empty = client.post(&uri, json!({ "reason": "  " })).await;
    assert_eq!(empty.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(stock(&db, 1).await, 0);

    let reason = json!({ "reason": "Salah input" });
    let (a, b) = tokio::join!(
        client.post(&uri, reason.clone()),
        client.post(&uri, reason.clone())
    );
    let mut statuses = [a.status, b.status];
    statuses.sort();
    assert_eq!(statuses, [StatusCode::NO_CONTENT, StatusCode::CONFLICT]);
    assert_eq!(batches(&db, 1).await, before);
    assert_eq!(stock(&db, 1).await, 2);

    let sale = client.get(&format!("/api/sales/{id}")).await.body;
    assert_eq!(sale["status"], "cancelled");
    assert_eq!(sale["cancelled_by"], "Pemilik");
    assert_eq!(sale["cancel_reason"], "Salah input");
    assert_eq!(sale["can_return"], false);
    let summary = today(&client).await;
    assert_eq!(summary["transactions"], 0);
    assert_eq!(money(&summary["revenue"]), Decimal::ZERO);

    let reply = client
        .post(
            &format!("/api/sales/{id}/returns"),
            form(json!([line(items[0], 1, true)]), None),
        )
        .await;
    assert_eq!(reply.status, StatusCode::CONFLICT);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn old_or_partly_returned_sales_cannot_be_cancelled(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let (id, items) = sell(&client, oil_and_service()).await;
    refund(&client, id, json!([line(items[0], 1, true)])).await;
    let uri = format!("/api/sales/{id}/cancel");
    let reply = client.post(&uri, json!({ "reason": "uji" })).await;
    assert_eq!(reply.status, StatusCode::CONFLICT);

    let one = json!([{ "type": "product", "id": 2, "quantity": 1 }]);
    let (old, _) = sell(&client, cart(one, "20000")).await;
    sqlx::query("UPDATE sales SET date = date - interval '1 day' WHERE id = $1")
        .bind(old)
        .execute(&db)
        .await
        .unwrap();
    let reply = client
        .post(
            &format!("/api/sales/{old}/cancel"),
            json!({ "reason": "uji" }),
        )
        .await;
    assert_eq!(reply.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(stock(&db, 2).await, 8);

    // Penjualan lama tanpa catatan batch ditolak, bukan mengarang modalnya.
    let item: i64 = sqlx::query_scalar("SELECT id FROM sale_items WHERE sale_id = 1")
        .fetch_one(&db)
        .await
        .unwrap();
    let reply = client
        .post(
            "/api/sales/1/returns",
            form(json!([line(item, 1, true)]), None),
        )
        .await;
    assert_eq!(reply.status, StatusCode::CONFLICT);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn returns_share_discount_and_tax_and_reduce_reports(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let before = batches(&db, 1).await;
    let (id, items) = sell(&client, oil_and_service()).await;

    // 100.000 - 40% diskon (12.000) + 40% pajak (9.680).
    let first = refund(&client, id, json!([line(items[0], 1, true)])).await;
    assert_eq!(first, Decimal::from(97_680));
    assert_eq!(stock(&db, 1).await, 1);
    let summary = today(&client).await;
    assert_eq!(summary["transactions"], 1);
    assert_eq!(money(&summary["revenue"]), Decimal::from(146_520));
    // Batch terakhir (60.000) kembali: 220.000 - 88.000 - 50.000.
    assert_eq!(money(&summary["profit"]), Decimal::from(82_000));

    let rest = json!([line(items[0], 1, true), line(items[1], 1, false)]);
    let second = refund(&client, id, rest).await;
    assert_eq!(first + second, Decimal::from(244_200));
    assert_eq!(batches(&db, 1).await, before);
    assert_eq!(stock(&db, 1).await, 2);
    let summary = today(&client).await;
    assert_eq!(money(&summary["revenue"]), Decimal::ZERO);
    assert_eq!(money(&summary["profit"]), Decimal::ZERO);

    let sale = client.get(&format!("/api/sales/{id}")).await.body;
    assert_eq!(sale["can_return"], false);
    assert_eq!(sale["returns"].as_array().unwrap().len(), 2);
    assert_eq!(sale["returns"][0]["items"][0]["restocked"], true);
    assert!(sale["returns"][1]["items"][1]["restocked"].is_null());

    let report = client.get("/api/reports/sales").await.body;
    assert_eq!(
        money(&report["summary"]["refunded"]),
        Decimal::from(244_200)
    );
    assert_eq!(report["returns"].as_array().unwrap().len(), 2);
    let month = client.get("/api/reports/profit-loss").await.body;
    assert_eq!(money(&month["breakdown"]["product_revenue"]), Decimal::ZERO);
    assert_eq!(money(&month["breakdown"]["product_cogs"]), Decimal::ZERO);
    assert_eq!(money(&month["breakdown"]["service_revenue"]), Decimal::ZERO);
    assert_eq!(money(&month["summary"]["tax"]), Decimal::ZERO);
    // Dibayar QRIS, dikembalikan tunai: masing-masing masuk ke cara bayarnya.
    let qris = client
        .get("/api/reports/sales?payment_method=qris")
        .await
        .body;
    assert_eq!(money(&qris["summary"]["revenue"]), Decimal::from(244_200));
    let cash = client
        .get("/api/reports/sales?payment_method=cash")
        .await
        .body;
    assert_eq!(money(&cash["summary"]["revenue"]), Decimal::from(-244_200));
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn rounding_never_loses_a_cent(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    // 7 x 3.333,33 = 23.333,31; diskon 1.000,01; pajak 11% = 2.456,66 (dibulatkan).
    let body = with(
        cart(
            json!([{ "type": "product", "id": 2, "quantity": 7, "custom_price": "3333.33" }]),
            "24789.96",
        ),
        json!({ "discount_amount": "1000.01", "tax_percentage": 11 }),
    );
    let (id, items) = sell(&client, body).await;
    let mut paid_back = Decimal::ZERO;
    for _ in 0..7 {
        let part = refund(&client, id, json!([line(items[0], 1, true)])).await;
        assert!(
            part > Decimal::from(3500) && part < Decimal::from(3600),
            "{part}"
        );
        paid_back += part;
    }
    assert_eq!(paid_back.to_string(), "24789.96");
    assert_eq!(stock(&db, 2).await, 9);
    let summary = today(&client).await;
    assert_eq!(money(&summary["revenue"]), Decimal::ZERO);
    assert_eq!(money(&summary["profit"]), Decimal::ZERO);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn damaged_goods_are_refunded_but_not_restocked(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let two = json!([{ "type": "product", "id": 1, "quantity": 2 }]);
    let (id, items) = sell(&client, cart(two, "200000")).await;
    let total = refund(&client, id, json!([line(items[0], 1, false)])).await;
    assert_eq!(total, Decimal::from(100_000));
    assert_eq!(stock(&db, 1).await, 0);
    // Omzet tinggal 100.000, tetapi modal dua barang (110.000) sudah keluar.
    assert_eq!(
        money(&today(&client).await["profit"]),
        Decimal::from(-10_000)
    );

    // Sisa satu barang kembali ke batch yang belum terpakai oleh retur sebelumnya.
    refund(&client, id, json!([line(items[0], 1, true)])).await;
    assert_eq!(stock(&db, 1).await, 1);
    assert_eq!(batches(&db, 1).await, [(1, 0), (2, 1)]);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn invalid_returns_change_nothing(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let (id, items) = sell(&client, oil_and_service()).await;
    let one = json!([{ "type": "product", "id": 2, "quantity": 1 }]);
    let (_, other) = sell(&client, cart(one, "20000")).await;
    let good = json!([line(items[0], 1, true)]);
    let uri = format!("/api/sales/{id}/returns");
    for (body, status) in [
        (form(json!([]), None), StatusCode::UNPROCESSABLE_ENTITY),
        (
            form(json!([line(items[0], 0, true)]), None),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            form(json!([line(items[0], -1, true)]), None),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            form(json!([line(items[0], 3, true)]), None),
            StatusCode::CONFLICT,
        ),
        (
            form(json!([line(other[0], 1, true)]), None),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            form(
                json!([line(items[0], 1, true), line(items[0], 1, true)]),
                None,
            ),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (form(good.clone(), Some("100000")), StatusCode::CONFLICT),
        (
            with(form(good.clone(), Some("97680")), json!({ "reason": "" })),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            with(
                form(good.clone(), Some("97680")),
                json!({ "refund_method": "utang" }),
            ),
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
    ] {
        let reply = client.post(&uri, body.clone()).await;
        assert_eq!(reply.status, status, "{body}");
    }
    // Hitungan uang kembali tanpa menyimpan juga tidak mengubah stok.
    assert_eq!(
        client.post(&uri, form(good, None)).await.status,
        StatusCode::OK
    );
    assert_eq!(stock(&db, 1).await, 0);
    let saved: i64 = sqlx::query_scalar("SELECT count(*) FROM sale_returns")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(saved, 0);
    let missing = client
        .post(
            "/api/sales/999/returns",
            form(json!([line(1, 1, true)]), None),
        )
        .await;
    assert_eq!(missing.status, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn repeated_or_competing_returns_pay_back_once(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let two = json!([{ "type": "product", "id": 1, "quantity": 2 }]);
    let (id, items) = sell(&client, cart(two, "200000")).await;
    let uri = format!("/api/sales/{id}/returns");
    let count = async || -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM sale_returns")
            .fetch_one(&db)
            .await
            .unwrap()
    };

    let same = form(json!([line(items[0], 1, true)]), Some("100000"));
    let replies = tokio::join!(
        client.post(&uri, same.clone()),
        client.post(&uri, same.clone()),
        client.post(&uri, same.clone()),
    );
    for reply in [&replies.0, &replies.1, &replies.2] {
        assert!(reply.status.is_success());
        assert_eq!(reply.body["id"], replies.0.body["id"]);
    }
    assert_eq!(count().await, 1);

    // Tinggal satu barang, diretur dari tiga perangkat sekaligus.
    let other = || form(json!([line(items[0], 1, true)]), Some("100000"));
    let replies = tokio::join!(
        client.post(&uri, other()),
        client.post(&uri, other()),
        client.post(&uri, other()),
    );
    let done = [&replies.0, &replies.1, &replies.2]
        .iter()
        .filter(|reply| reply.status == StatusCode::CREATED)
        .count();
    assert_eq!(done, 1);
    assert_eq!(count().await, 2);
    assert_eq!(stock(&db, 1).await, 2);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn returns_and_sales_at_the_same_time_do_not_deadlock(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let both = |first: i64, second: i64| json!([{ "type": "product", "id": first, "quantity": 1 }, { "type": "product", "id": second, "quantity": 1 }]);
    sqlx::query("UPDATE products SET stock = 100 WHERE id IN (1, 2)")
        .execute(&db)
        .await
        .unwrap();
    sqlx::query(
        "UPDATE product_batches SET initial_quantity = 100, remaining_quantity = CASE id WHEN 2 THEN 0 ELSE 100 END",
    )
    .execute(&db)
    .await
    .unwrap();
    for _ in 0..8 {
        let (id, items) = sell(&client, cart(both(1, 2), "120000")).await;
        let back = form(
            json!([line(items[1], 1, true), line(items[0], 1, true)]),
            Some("120000"),
        );
        let uri = format!("/api/sales/{id}/returns");
        let (a, b, c) = tokio::join!(
            client.post(&uri, back),
            client.post("/api/sales", cart(both(1, 2), "120000")),
            client.post("/api/sales", cart(both(2, 1), "120000")),
        );
        assert_eq!(a.status, StatusCode::CREATED, "{}", a.body);
        assert_eq!(b.status, StatusCode::CREATED, "{}", b.body);
        assert_eq!(c.status, StatusCode::CREATED, "{}", c.body);
    }
    assert_eq!(stock(&db, 1).await, 84);
    assert_eq!(stock(&db, 2).await, 84);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn returning_an_old_sale_never_changes_past_reports(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let two = json!([{ "type": "product", "id": 1, "quantity": 2 }]);
    let (id, items) = sell(&client, cart(two, "200000")).await;
    sqlx::query("UPDATE sales SET date = '2026-03-15 10:00' WHERE id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    let march = async || {
        let range = "start_date=2026-03-01&end_date=2026-03-31";
        [
            client
                .get("/api/reports/profit-loss?month=2026-03")
                .await
                .body,
            client
                .get(&format!("/api/reports/sales?{range}"))
                .await
                .body,
            client
                .get(&format!("/api/reports/cashflow?{range}"))
                .await
                .body,
        ]
    };
    let before = march().await;
    refund(&client, id, json!([line(items[0], 1, true)])).await;
    assert_eq!(march().await, before);

    let now = client.get("/api/reports/profit-loss").await.body;
    assert_eq!(money(&now["summary"]["net_sales"]), Decimal::from(-100_000));
    assert_eq!(
        money(&now["summary"]["gross_profit"]),
        Decimal::from(-40_000)
    );
    let cash = client.get("/api/reports/cashflow").await.body;
    assert_eq!(money(&cash["summary"]["cash_out"]), Decimal::from(100_000));
    assert_eq!(money(&cash["summary"]["net"]), Decimal::from(-100_000));
    assert_eq!(cash["transactions"][0]["kind"], "return");
    assert_eq!(cash["transactions"][0]["link_id"], id);
    let daily: Decimal = cash["chart"]
        .as_array()
        .unwrap()
        .iter()
        .map(|day| money(&day["cash_out"]))
        .sum();
    assert_eq!(daily, Decimal::from(100_000));
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn history_can_be_searched(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    let body = with(
        cart(
            json!([{ "type": "product", "id": 2, "quantity": 2 }]),
            "40000",
        ),
        json!({ "customer_id": 1, "vehicle_id": 1 }),
    );
    let (id, items) = sell(&client, body).await;
    refund(&client, id, json!([line(items[0], 1, true)])).await;
    for search in ["budi", "D%201%20A"] {
        let found = client
            .get(&format!("/api/sales?search={search}"))
            .await
            .body;
        assert_eq!(found["total"], 1, "{search}");
        assert_eq!(found["items"][0]["id"], id);
        assert_eq!(found["items"][0]["refunded"], "20000.00");
    }
    let all = client.get("/api/sales").await.body;
    // Empat dari data awal (yang dibatalkan ikut, yang dihapus tidak) dan satu baru.
    assert_eq!(all["total"], 5);
    assert_eq!(all["items"][0]["id"], id);
}

#[sqlx::test(migrations = false, fixtures("schema", "data"))]
async fn partial_refunds_are_whole_rupiah(db: PgPool) {
    let client = Client::logged_in(db.clone()).await;
    // (60.000 - 10.000) + 11% = 55.500; sepertiganya bukan angka bulat dalam sen.
    let body = with(
        cart(
            json!([{ "type": "product", "id": 2, "quantity": 3 }]),
            "55500",
        ),
        json!({ "discount_amount": 10000, "tax_percentage": 11 }),
    );
    let (id, items) = sell(&client, body).await;
    let mut total = Decimal::ZERO;
    for _ in 0..3 {
        let part = refund(&client, id, json!([line(items[0], 1, true)])).await;
        assert!(part.normalize().scale() == 0, "{part}");
        total += part;
    }
    assert_eq!(total, Decimal::from(55_500));
}
