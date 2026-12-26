//! Status cadangan data, dibaca dari catatan yang ditulis `cadangkan-data.ps1`.

use axum::{Json, extract::State};
use chrono::{Duration, NaiveDateTime};
use serde::{Deserialize, Serialize};

use crate::{AppState, auth::Owner, now_local};

const LATE_AFTER: Duration = Duration::days(2);

#[derive(Default, Deserialize)]
struct Status {
    last_backup: Option<NaiveDateTime>,
    last_copy: Option<NaiveDateTime>,
    error: Option<String>,
}

#[derive(Serialize)]
pub struct BackupStatus {
    last_backup: Option<NaiveDateTime>,
    /// Salinan terakhir di drive lain; tanpa ini data hilang bila disk utama rusak.
    last_copy: Option<NaiveDateTime>,
    error: Option<String>,
    backup_late: bool,
    copy_late: bool,
}

pub async fn status(_: Owner, State(state): State<AppState>) -> Json<BackupStatus> {
    // Catatan yang hilang atau rusak sama artinya dengan belum pernah dicadangkan.
    let status: Status = tokio::fs::read(state.backup_dir.join("status.json"))
        .await
        .ok()
        .and_then(|content| serde_json::from_slice(&content).ok())
        .unwrap_or_default();
    let limit = now_local() - LATE_AFTER;
    let is_late = |time: Option<NaiveDateTime>| time.is_none_or(|time| time < limit);
    Json(BackupStatus {
        backup_late: is_late(status.last_backup),
        copy_late: is_late(status.last_copy),
        last_backup: status.last_backup,
        last_copy: status.last_copy,
        error: status.error,
    })
}
