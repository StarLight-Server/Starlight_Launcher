// SPDX-FileCopyrightText: 2026 StarLight Team
// SPDX-License-Identifier: GPL-3.0-only

//! The 1.0.x release and beta databases can point at the same profiles folder.
//! Selecting the wrong empty index would permanently complete the one-time import.

use futures::future::BoxFuture;
use sqlx::Connection;
use std::path::{Path, PathBuf};

const RELEASE: &str = "release/app.db";
const BETA: &str = "beta/app.db";
pub(super) const PATHS: [&str; 3] = [RELEASE, BETA, super::LEGACY_APP_DB_FILE];

/// Only fixed relative names and counts cross the UI boundary. The caller
/// cannot inject a path or switch the user's software update channel.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LegacyInstanceConflict {
    pub empty: &'static str,
    pub alternative: &'static str,
    pub instances: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LegacyInstanceChoice {
    ImportAlternative,
    SkipAlternative,
    Cancel,
}

pub type LegacyInstancePicker = dyn Fn(LegacyInstanceConflict) -> BoxFuture<'static, LegacyInstanceChoice>
    + Send
    + Sync;

pub(super) async fn preferred(
    root: &Path,
) -> crate::Result<Option<&'static str>> {
    let release = tokio::fs::try_exists(root.join(RELEASE)).await?;
    let beta = tokio::fs::try_exists(root.join(BETA)).await?;
    Ok(match (release, beta) {
        (true, true)
            if super::resolve_update_channel(root).await? == "beta" =>
        {
            Some(BETA)
        }
        (true, _) => Some(RELEASE),
        (false, true) => Some(BETA),
        (false, false) => {
            tokio::fs::try_exists(root.join(super::LEGACY_APP_DB_FILE))
                .await?
                .then_some(super::LEGACY_APP_DB_FILE)
        }
    })
}

/// Count stored instance records without loading account or launch data.
/// An unrecognized schema is not evidence that a library is empty.
pub async fn stored_instance_count(
    db: &mut sqlx::SqliteConnection,
) -> sqlx::Result<Option<i64>> {
    let table: Option<String> = sqlx::query_scalar(
        "SELECT name FROM main.sqlite_schema WHERE type='table' AND name IN ('instances','profiles') ORDER BY name LIMIT 1",
    ).fetch_optional(&mut *db).await?;
    let count = match table.as_deref() {
        Some("instances") => {
            sqlx::query_scalar("SELECT count(*) FROM main.instances")
                .fetch_one(&mut *db)
                .await?
        }
        // Pre-content-set releases called the same collection profiles.
        Some("profiles") => {
            sqlx::query_scalar("SELECT count(*) FROM main.profiles")
                .fetch_one(&mut *db)
                .await?
        }
        _ => return Ok(None),
    };
    Ok(Some(count))
}

// Use SQLite, including its WAL view. Neither file size nor last-write time
// tells us whether the launcher actually has any instances to list.
async fn instance_count(path: &Path) -> crate::Result<i64> {
    let mut db = crate::state::db_backup::open_read_only_db(path).await?;
    let count = stored_instance_count(&mut db).await?;
    let count = match count {
        Some(n) => n,
        None => {
            let blank: bool = sqlx::query_scalar(
                "SELECT NOT EXISTS(SELECT 1 FROM main.sqlite_schema)",
            )
            .fetch_one(&mut db)
            .await?;
            if !blank {
                return Err(crate::ErrorKind::InputError(
                    "Unrecognized legacy instance database schema".into(),
                )
                .into());
            }
            0
        }
    };
    db.close().await?;
    Ok(count)
}

pub(super) struct Source {
    pub path: PathBuf,
    confirmed_count: Option<i64>,
}

impl Source {
    pub fn existing(path: PathBuf) -> Self {
        Self {
            path,
            confirmed_count: None,
        }
    }

    // The user may leave the dialog open while an older launcher updates
    // its database. Check the actual snapshot before writing any receipts.
    pub async fn verify(&self, snapshot: &Path) -> crate::Result<()> {
        if let Some(expected) = self.confirmed_count
            && instance_count(snapshot).await? != expected
        {
            return Err(crate::ErrorKind::InputError(
                "The legacy instance count changed during selection. Close other launchers and restart to choose again.".into()
            ).into());
        }
        Ok(())
    }
}

pub(super) async fn choose(
    root: &Path,
    picker: Option<&LegacyInstancePicker>,
) -> crate::Result<Option<Source>> {
    let Some(selected) = preferred(root).await? else {
        return Ok(None);
    };
    let mut preferred = Source::existing(root.join(selected));
    for alternative in PATHS {
        if alternative == selected
            || !tokio::fs::try_exists(root.join(alternative)).await?
        {
            continue;
        }
        // Never replace a populated selection, even if another index is larger.
        if instance_count(&preferred.path).await? != 0 {
            break;
        }
        let other = root.join(alternative);
        let instances = instance_count(&other).await?;
        if instances == 0 {
            continue;
        }
        let conflict = LegacyInstanceConflict {
            empty: selected,
            alternative,
            instances,
        };
        let choice = match picker {
            Some(pick) => pick(conflict).await,
            None => LegacyInstanceChoice::Cancel,
        };
        match choice {
            LegacyInstanceChoice::ImportAlternative => {
                return Ok(Some(Source {
                    path: other,
                    confirmed_count: Some(instances),
                }));
            }
            LegacyInstanceChoice::SkipAlternative => {
                preferred.confirmed_count = Some(0)
            }
            LegacyInstanceChoice::Cancel => {
                return Err(crate::ErrorKind::InputError(format!(
                    "Select a legacy instance source before importing. {selected} is empty and {alternative} contains {instances} instance(s). Restart to choose again."
                )).into());
            }
        }
    }
    Ok(Some(preferred))
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::{
        SqliteConnectOptions, SqliteConnection, SqliteJournalMode,
    };

    async fn index(
        root: &Path,
        name: &str,
        entries: usize,
    ) -> SqliteConnection {
        let path = root.join(name);
        tokio::fs::create_dir_all(path.parent().unwrap())
            .await
            .unwrap();
        let mut db = SqliteConnection::connect_with(
            &SqliteConnectOptions::new()
                .filename(path)
                .create_if_missing(true)
                .journal_mode(SqliteJournalMode::Wal),
        )
        .await
        .unwrap();
        sqlx::query("CREATE TABLE instances(id INTEGER PRIMARY KEY)")
            .execute(&mut db)
            .await
            .unwrap();
        for _ in 0..entries {
            sqlx::query("INSERT INTO instances DEFAULT VALUES")
                .execute(&mut db)
                .await
                .unwrap();
        }
        db
    }

    #[tokio::test]
    async fn null_channel_sees_committed_wal_rows_and_preserves_preferences() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let channel = super::super::update_channel_state_file_path(root);
        let preferences = br#"{"active_channel":null,"updates_paused":true}"#;
        tokio::fs::write(&channel, preferences).await.unwrap();
        let (empty, alternate) =
            if super::super::default_update_channel() == "release" {
                (RELEASE, BETA)
            } else {
                (BETA, RELEASE)
            };
        index(root, empty, 0).await.close().await.unwrap();
        let writer = index(root, alternate, 2).await;
        assert!(root.join(format!("{alternate}-wal")).is_file());
        let pick =
            move |conflict: LegacyInstanceConflict| -> BoxFuture<'static, _> {
                assert_eq!(conflict.empty, empty);
                assert_eq!(conflict.instances, 2);
                Box::pin(async { LegacyInstanceChoice::ImportAlternative })
            };
        assert_eq!(
            choose(root, Some(&pick))
                .await
                .unwrap()
                .map(|source| source.path),
            Some(root.join(alternate))
        );
        assert_eq!(tokio::fs::read(channel).await.unwrap(), preferences);
        writer.close().await.unwrap();
    }

    #[tokio::test]
    async fn an_older_root_database_is_offered_only_when_the_channel_is_empty()
    {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let mut db = index(root, "app.db", 3).await;
        sqlx::query("ALTER TABLE instances RENAME TO profiles")
            .execute(&mut db)
            .await
            .unwrap();
        db.close().await.unwrap();
        index(root, RELEASE, 0).await.close().await.unwrap();
        let pick = |conflict: LegacyInstanceConflict| -> BoxFuture<'static, _> {
            assert_eq!(conflict.alternative, "app.db");
            assert_eq!(conflict.instances, 3);
            Box::pin(async { LegacyInstanceChoice::ImportAlternative })
        };
        assert_eq!(
            choose(root, Some(&pick))
                .await
                .unwrap()
                .map(|source| source.path),
            Some(root.join("app.db"))
        );
    }

    #[tokio::test]
    async fn a_populated_selection_never_opens_an_unreadable_alternate() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        index(root, RELEASE, 1).await.close().await.unwrap();
        tokio::fs::write(root.join("app.db"), b"not a database")
            .await
            .unwrap();
        assert_eq!(
            choose(root, None).await.unwrap().map(|source| source.path),
            Some(root.join(RELEASE))
        );
    }

    #[tokio::test]
    async fn failures_are_not_mistaken_for_an_empty_index() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        index(root, "app.db", 1).await.close().await.unwrap();
        tokio::fs::create_dir(root.join("beta")).await.unwrap();
        tokio::fs::write(root.join(BETA), b"not a database")
            .await
            .unwrap();
        let never: &LegacyInstancePicker = &|_| panic!("unexpected choice");
        assert!(choose(root, Some(never)).await.is_err());
        assert_eq!(
            tokio::fs::read(root.join(BETA)).await.unwrap(),
            b"not a database"
        );
    }
}
