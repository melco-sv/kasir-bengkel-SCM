#![allow(dead_code)]

use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header},
};
use http_body_util::BodyExt;
use scm_api::{AppState, router};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;

pub const ORIGIN: &str = "http://localhost:3000";

pub struct Reply {
    pub status: StatusCode,
    pub cookie: Option<String>,
    pub body: Value,
}

pub struct Client {
    app: Router,
    pub cookie: Option<String>,
}

impl Client {
    pub fn new(db: PgPool) -> Self {
        // Setiap klien punya file sendiri karena semua test berjalan bersamaan.
        let printer_file =
            std::env::temp_dir().join(format!("scm-api-test/printer-{}.json", Uuid::new_v4()));
        Self {
            app: router(AppState::new(
                db,
                ORIGIN.into(),
                std::env::temp_dir().join("scm-api-test"),
                std::env::temp_dir().join("scm-api-test/cadangan"),
                printer_file,
            )),
            cookie: None,
        }
    }

    /// Masuk sebagai pemilik.
    pub async fn logged_in(db: PgPool) -> Self {
        Self::logged_in_as(db, "pemilik@example.com").await
    }

    pub async fn logged_in_as(db: PgPool, email: &str) -> Self {
        let mut client = Self::new(db);
        let reply = client.login(email, "rahasia-uji").await;
        assert_eq!(reply.status, StatusCode::OK);
        let cookie = reply.cookie.unwrap();
        client.cookie = Some(cookie.split(';').next().unwrap().to_owned());
        client
    }

    pub async fn send(&self, method: &str, uri: &str, origin: &str, body: Option<Value>) -> Reply {
        let mut request = Request::builder()
            .method(method)
            .uri(uri)
            .header(header::ORIGIN, origin);
        if let Some(cookie) = &self.cookie {
            request = request.header(header::COOKIE, cookie);
        }
        let body = match body {
            Some(json) => {
                request = request.header(header::CONTENT_TYPE, "application/json");
                Body::from(json.to_string())
            }
            None => Body::empty(),
        };
        let response = self
            .app
            .clone()
            .oneshot(request.body(body).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let cookie = response
            .headers()
            .get(header::SET_COOKIE)
            .map(|c| c.to_str().unwrap().to_owned());
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        Reply {
            status,
            cookie,
            body: serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        }
    }

    pub async fn login(&self, email: &str, password: &str) -> Reply {
        let body = json!({ "email": email, "password": password });
        self.send("POST", "/api/login", ORIGIN, Some(body)).await
    }

    pub async fn get(&self, uri: &str) -> Reply {
        self.send("GET", uri, ORIGIN, None).await
    }

    pub async fn post(&self, uri: &str, body: Value) -> Reply {
        self.send("POST", uri, ORIGIN, Some(body)).await
    }

    pub async fn put(&self, uri: &str, body: Value) -> Reply {
        self.send("PUT", uri, ORIGIN, Some(body)).await
    }

    pub async fn delete(&self, uri: &str) -> Reply {
        self.send("DELETE", uri, ORIGIN, None).await
    }
}

pub fn cart(items: Value, total: &str) -> Value {
    json!({
        "checkout_key": Uuid::new_v4(), "items": items, "payment_method": "qris", "expected_total": total,
    })
}

pub fn with(mut body: Value, changes: Value) -> Value {
    body.as_object_mut()
        .unwrap()
        .extend(changes.as_object().unwrap().clone());
    body
}

/// Stok produk dan jumlah sisa batch; keduanya harus selalu sama.
pub async fn stock(db: &PgPool, id: i64) -> i64 {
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
