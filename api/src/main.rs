use std::{
    env,
    path::{Path, PathBuf},
};

use scm_api::{AppState, reset_password, router};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

type BoxError = Box<dyn std::error::Error>;

#[tokio::main]
async fn main() -> Result<(), BoxError> {
    tracing_subscriber::fmt::init();

    // Selama masa transisi, pengaturan database dibaca dari .env milik Laravel.
    let env_file = Path::new(env!("CARGO_MANIFEST_DIR")).join("../.env");
    if env_file.exists() {
        dotenvy::from_path(&env_file)?;
    }

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect_with(database_options()?)
        .await?;
    let mut args = env::args().skip(1);
    if let Some(command) = args.next() {
        return match (command.as_str(), args.next()) {
            ("reset-password", Some(email)) => {
                let password = rpassword::prompt_password("Password baru (tidak terlihat): ")?;
                if password != rpassword::prompt_password("Ulangi password baru: ")? {
                    return Err("Kedua password tidak sama.".into());
                }
                reset_password(&db, &email, password).await?;
                println!("Password {email} sudah diganti.");
                Ok(())
            }
            _ => Err("Perintah yang tersedia: reset-password <email>".into()),
        };
    }

    let upload_dir = env::var_os("UPLOAD_DIR").map_or_else(
        || Path::new(env!("CARGO_MANIFEST_DIR")).join("../storage/app/public"),
        PathBuf::from,
    );
    let backup_dir = env::var_os("BACKUP_DIR").map_or_else(
        || Path::new(env!("CARGO_MANIFEST_DIR")).join("../storage/app/private/cadangan"),
        PathBuf::from,
    );
    let printer_file = env::var_os("PRINTER_FILE").map_or_else(
        || Path::new(env!("CARGO_MANIFEST_DIR")).join("../storage/app/private/printer.json"),
        PathBuf::from,
    );
    let web_origin = env::var("WEB_ORIGIN").unwrap_or_else(|_| "http://localhost:3000".into());
    let port: u16 = env::var("API_PORT")
        .unwrap_or_else(|_| "8081".into())
        .parse()?;

    // Bawaannya hanya untuk komputer ini. Di Docker, API harus bisa dicapai kontainer tampilan.
    let host = env::var("API_HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let listener = tokio::net::TcpListener::bind((host.as_str(), port)).await?;
    tracing::info!("API berjalan di http://{}", listener.local_addr()?);
    axum::serve(
        listener,
        router(AppState::new(
            db,
            web_origin,
            upload_dir,
            backup_dir,
            printer_file,
        )),
    )
    .with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    })
    .await?;
    Ok(())
}

fn database_options() -> Result<PgConnectOptions, BoxError> {
    let required = |key: &str| env::var(key).map_err(|_| format!("{key} belum diatur di .env"));
    if required("DB_CONNECTION")? != "pgsql" {
        return Err("DB_CONNECTION harus pgsql".into());
    }
    Ok(PgConnectOptions::new()
        .host(&required("DB_HOST")?)
        .port(required("DB_PORT")?.parse()?)
        .database(&required("DB_DATABASE")?)
        .username(&required("DB_USERNAME")?)
        .password(&required("DB_PASSWORD")?))
}
