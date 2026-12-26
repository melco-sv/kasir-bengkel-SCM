//! Pengaturan printer dan cetak struk, dengan printer LAN tiruan.

mod common;

use axum::http::StatusCode;
use common::{Client, cart, with};
use serde_json::{Value, json};
use sqlx::PgPool;
use tokio::{io::AsyncReadExt, net::TcpListener, sync::mpsc};

/// Printer tiruan: mengirim balik setiap cetakan yang diterimanya.
async fn printer() -> (String, mpsc::UnboundedReceiver<Vec<u8>>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap().to_string();
    let (sender, receiver) = mpsc::unbounded_channel();
    tokio::spawn(async move {
        while let Ok((mut stream, _)) = listener.accept().await {
            let mut bytes = Vec::new();
            stream.read_to_end(&mut bytes).await.unwrap();
            let _ = sender.send(bytes);
        }
    });
    (address, receiver)
}

fn config(target: &str, paper: u8) -> Value {
    json!({ "kind": "network", "target": target, "name": "Printer kasir", "paper": paper, "cut": true, "auto_print": true })
}

/// Baris teks tanpa perintah printer.
fn lines(bytes: &[u8]) -> Vec<String> {
    let mut text = String::new();
    let mut rest = bytes.iter();
    while let Some(byte) = rest.next() {
        match byte {
            0x1b => {
                if rest.next() != Some(&b'@') {
                    rest.next();
                }
            }
            0x1d => {
                if rest.next() == Some(&b'V') {
                    rest.next();
                }
                rest.next();
            }
            byte => text.push(char::from(*byte)),
        }
    }
    text.lines().map(str::to_owned).collect()
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn receipts_are_printed_for_both_paper_sizes(db: PgPool) {
    let owner = Client::logged_in(db).await;
    let body = with(
        cart(
            json!([{ "type": "product", "id": 1, "quantity": 2 }, { "type": "service", "id": 1, "quantity": 1 }]),
            "244200.00",
        ),
        json!({ "discount_amount": 30000, "tax_percentage": 11, "customer_id": 1, "vehicle_id": 1 }),
    );
    let sale = owner.post("/api/sales", body).await.body["id"].clone();
    let print = format!("/api/sales/{sale}/print");
    assert_eq!(
        owner.post(&print, json!({})).await.status,
        StatusCode::CONFLICT
    );

    let (address, mut paper) = printer().await;
    for (size, width) in [(58, 32), (80, 48)] {
        let saved = owner.put("/api/printer", config(&address, size)).await;
        assert_eq!(saved.status, StatusCode::NO_CONTENT, "{}", saved.body);
        let reply = owner.post(&print, json!({})).await;
        assert_eq!(reply.status, StatusCode::NO_CONTENT, "{}", reply.body);
        let bytes = paper.recv().await.unwrap();
        assert!(bytes.starts_with(b"\x1b@"));
        assert!(bytes.ends_with(b"\x1dVB\0"));
        let lines = lines(&bytes);
        assert!(lines.iter().all(|line| line.len() <= width), "{lines:#?}");
        let row = |label: &str, value: &str| format!("{label}{value:>w$}", w = width - label.len());
        for line in [
            row("2 x Rp 100.000", "Rp 200.000"),
            row("Diskon", "-Rp 30.000"),
            row("Pajak 11%", "Rp 24.200"),
            row("TOTAL", "Rp 244.200"),
            row("Dibayar (QRIS)", "Rp 244.200"),
            row("Pelanggan", "Budi Santoso"),
            row("Kendaraan", "D 1 A"),
        ] {
            assert!(lines.contains(&line), "{line} tidak ada di {lines:#?}");
        }
    }

    let reason = json!({ "reason": "Salah" });
    owner
        .post(&format!("/api/sales/{sale}/cancel"), reason)
        .await;
    owner.post(&print, json!({})).await;
    let cancelled = lines(&paper.recv().await.unwrap());
    assert!(cancelled.contains(&"*** DIBATALKAN ***".to_owned()));
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn only_the_owner_sets_up_the_printer(db: PgPool) {
    let owner = Client::logged_in(db.clone()).await;
    let cashier = Client::logged_in_as(db, "kasir@example.com").await;
    let (address, mut paper) = printer().await;
    assert!(owner.get("/api/printer").await.body.is_null());
    for reply in [
        cashier.put("/api/printer", config(&address, 58)).await,
        cashier
            .post("/api/printer/test", config(&address, 58))
            .await,
        cashier.get("/api/printer/devices").await,
        cashier.delete("/api/printer").await,
    ] {
        assert_eq!(reply.status, StatusCode::FORBIDDEN);
    }
    // Kasir tetap boleh tahu apakah printer sudah siap.
    assert_eq!(cashier.get("/api/printer").await.status, StatusCode::OK);

    let test = owner.post("/api/printer/test", config(&address, 58)).await;
    assert_eq!(test.status, StatusCode::NO_CONTENT, "{}", test.body);
    let page = lines(&paper.recv().await.unwrap());
    assert!(page.contains(&"12345678901234567890123456789012".to_owned()));
    // Tes tidak menyimpan apa pun.
    assert!(owner.get("/api/printer").await.body.is_null());

    for bad in [
        config("8.8.8.8", 58),
        config("bukan alamat", 58),
        config(&address, 70),
        with(config("COM250", 58), json!({ "kind": "serial" })),
        with(config("vid_ffff&pid_ffff", 58), json!({ "kind": "usb" })),
    ] {
        let reply = owner.put("/api/printer", bad.clone()).await;
        assert_eq!(
            reply.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{bad}: {}",
            reply.body
        );
    }

    owner.put("/api/printer", config(&address, 58)).await;
    assert_eq!(owner.get("/api/printer").await.body["target"], address);
    owner.delete("/api/printer").await;
    assert!(owner.get("/api/printer").await.body.is_null());
}

#[sqlx::test(fixtures("fixtures/schema.sql", "fixtures/data.sql"))]
async fn a_printer_that_is_off_gives_a_clear_message(db: PgPool) {
    let owner = Client::logged_in(db).await;
    // Port yang baru saja dilepas, jadi tidak ada yang menjawab.
    let address = {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        listener.local_addr().unwrap().to_string()
    };
    owner.put("/api/printer", config(&address, 58)).await;
    let reply = owner.post("/api/sales/1/print", json!({})).await;
    assert_eq!(reply.status, StatusCode::SERVICE_UNAVAILABLE);
    let message = reply.body["message"].as_str().unwrap();
    assert!(message.contains("Printer tidak ditemukan"), "{message}");
}
