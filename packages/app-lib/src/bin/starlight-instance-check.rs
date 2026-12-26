// SPDX-FileCopyrightText: 2026 StarLight Team
// SPDX-License-Identifier: GPL-3.0-only

//! Offline support tool for comparing launcher indexes. No launcher state,
//! logging, account reads, database migrations or network clients are started.

use sqlx::Connection;
use sqlx::sqlite::{SqliteConnectOptions, SqliteConnection};
use std::io::{self, IsTerminal};
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use std::{env, fs};
use theseus::state::db::{read_update_channel_state, stored_instance_count};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

fn stamp(path: &Path) -> io::Result<Option<(u64, SystemTime)>> {
    match fs::metadata(path) {
        Ok(info) => Ok(Some((info.len(), info.modified()?))),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

async fn inspect(path: &Path) -> Result<Option<i64>> {
    let sidecar = |suffix: &str| {
        let mut file = path.as_os_str().to_owned();
        file.push(suffix);
        PathBuf::from(file)
    };
    let wal = sidecar("-wal");
    let journal = sidecar("-journal");
    let current = || -> io::Result<_> {
        if stamp(&journal)?.is_some_and(|(size, _)| size != 0) {
            return Err(io::Error::other("pending rollback journal"));
        }
        Ok((stamp(path)?, stamp(&wal)?))
    };
    let before = current()?;
    let mut options = SqliteConnectOptions::new()
        .read_only(true)
        .create_if_missing(false);
    // An immutable read never creates SQLite sidecars, but can miss WAL
    // commits. If there are WAL frames, read a disposable, private copy.
    let copy = if before.1.is_some_and(|(size, _)| size != 0) {
        let temp = tempfile::tempdir()?;
        let file = temp.path().join("app.db");
        fs::copy(path, &file)?;
        fs::copy(&wal, temp.path().join("app.db-wal"))?;
        options = options.filename(file);
        Some(temp)
    } else {
        options = options.filename(path).immutable(true);
        None
    };
    let mut db = SqliteConnection::connect_with(&options).await?;
    let count = stored_instance_count(&mut db).await?;
    db.close().await?;
    if let Some(temp) = copy {
        temp.close()?;
    }
    if before != current()? {
        return Err("database changed during inspection".into());
    }
    Ok(count)
}

async fn report(label: &str, path: &Path) {
    // Never print user-defined paths, account data, instance names or raw
    // errors, so that a screenshot of the counts is safe to send to support.
    match inspect(path).await {
        Ok(Some(n)) => println!("  {label}    {n} 个实例"),
        Ok(None) => println!("  {label}    未识别到实例表"),
        Err(_) => println!("  {label}    无法确认，请核对离线备份后重试"),
    }
}

// Count local configuration files only. Neither filenames nor JSON fields
// belong in a support screenshot. Do not walk linked game directories.
fn local_entry(path: &Path) -> io::Result<Option<fs::FileType>> {
    let metadata = match fs::symlink_metadata(path) {
        Ok(info) => info,
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            return Ok(None);
        }
        Err(error) => return Err(error),
    };
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        use windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT;
        if metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0 {
            return Ok(None);
        }
    }
    Ok(Some(metadata.file_type()))
}

fn count_configs(profiles: &Path) -> io::Result<Option<usize>> {
    if !local_entry(profiles)?.is_some_and(|kind| kind.is_dir()) {
        return Ok(None);
    }
    let mut count = 0;
    for entry in fs::read_dir(profiles)? {
        let dir = entry?.path();
        if local_entry(&dir)?.is_some_and(|kind| kind.is_dir())
            && local_entry(&dir.join("axolotl_config.json"))?
                .is_some_and(|kind| kind.is_file())
        {
            count += 1;
        }
    }
    Ok(Some(count))
}

fn report_profiles(profiles: &Path) {
    match count_configs(profiles) {
        Ok(Some(count)) => {
            println!(
                "  profiles    {count} 个本地子目录含 axolotl_config.json"
            );
            println!("  只检查配置文件是否存在，未验证能否导入。未跟随链接。");
        }
        Ok(None) => {
            println!("  未发现普通的 profiles 目录。自定义位置可单独拖入。")
        }
        Err(_) => println!("  无法确认 profiles 目录中的配置文件数量。"),
    }
}

async fn scan(root: &Path) -> Result<()> {
    if root.is_file() {
        return match root.extension().and_then(|ext| ext.to_str()) {
            Some("db") => {
                report("指定数据库", root).await;
                Ok(())
            }
            _ => Err("expected a directory or database".into()),
        };
    }
    if !root.is_dir() {
        return Err("missing root".into());
    }
    let channel = match read_update_channel_state(root).await {
        Ok(state) => match state.active_channel.as_deref() {
            Some("release") => "正式版",
            Some("beta") => "Beta",
            None => "未明确指定",
            _ => "无法识别",
        },
        Err(_) => "无法读取",
    };
    let mut found = false;
    for name in [
        "release/app.db",
        "beta/app.db",
        "app.db",
        "data/instances.db",
        "data/persistence/legacy-app.db",
    ] {
        let file = root.join(name);
        if file.try_exists()? {
            if !found {
                println!("更新通道    {channel}");
            }
            report(name, &file).await;
            found = true;
        }
    }
    if !found
        && root
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.eq_ignore_ascii_case("profiles"))
    {
        report_profiles(root);
        return Ok(());
    }
    if !found {
        println!(
            "此目录中未发现实例数据库。请检查旧启动器的数据目录或便携版的 .Axolotl 文件夹。"
        );
    }
    for dir in [
        "Backups/app-db/release",
        "Backups/app-db/beta",
        "Backups/app-db",
    ] {
        let folder = root.join(dir);
        if !folder.try_exists()? {
            continue;
        }
        let mut backups = Vec::new();
        for entry in fs::read_dir(folder)? {
            let entry = entry?;
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if name.starts_with("app-db-before-")
                && name.ends_with(".db")
                && entry.file_type()?.is_file()
            {
                backups.push(entry.path());
            }
        }
        backups.sort();
        for (i, path) in backups.iter().enumerate() {
            report(&format!("{dir} 备份 #{}", i + 1), path).await;
        }
    }
    report_profiles(&root.join("profiles"));
    Ok(())
}

fn target() -> Option<PathBuf> {
    let mut args = env::args_os().skip(1);
    if let Some(path) = args.next() {
        return args.next().is_none().then(|| path.into());
    }
    if let Some(path) =
        env::var_os("THESEUS_CONFIG_DIR").filter(|v| !v.is_empty())
    {
        return Some(path.into());
    }
    Some(dirs::data_dir()?.join(theseus::brand::BUNDLE_IDENTIFIER))
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> std::process::ExitCode {
    println!("星光启动器 · 实例索引检查");
    println!("旧版 Beta 已下载正式版、正在等待重启时，请先另存数据再退出。");
    println!("请优先检查离线备份。此工具只统计数量，不修改源文件。");
    println!(
        "默认检查安装版。可拖入旧数据目录、.Axolotl、profiles 或单个 .db 文件。"
    );
    println!("备份按文件名排序。最新备份也可能为空，请检查早期备份。");
    println!("请勿上传数据库或用空库覆盖旧库。\n");
    let ok = match target() {
        Some(path) => scan(&path).await.is_ok(),
        None => false,
    };
    if !ok {
        println!("无法完成检查。请一次指定一个可读取的数据目录或 .db 文件。");
    }
    if io::stdin().is_terminal() {
        println!("\n按回车退出。");
        let _ = io::stdin().read_line(&mut String::new());
    }
    if ok {
        std::process::ExitCode::SUCCESS
    } else {
        std::process::ExitCode::FAILURE
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::SqliteJournalMode;

    #[test]
    fn counts_only_direct_local_folders_with_a_config_file() {
        let root = tempfile::tempdir().unwrap();
        let profiles = root.path().join("profiles");
        assert_eq!(count_configs(&profiles).unwrap(), None);
        fs::create_dir_all(profiles.join("未命名 存档/saves")).unwrap();
        fs::create_dir_all(profiles.join("nested/extra")).unwrap();
        fs::create_dir_all(profiles.join("invalid/axolotl_config.json"))
            .unwrap();
        fs::write(profiles.join("axolotl_config.json"), []).unwrap();
        fs::write(profiles.join("nested/extra/axolotl_config.json"), [])
            .unwrap();
        assert_eq!(count_configs(&profiles).unwrap(), Some(0));

        let candidate = profiles.join("未命名 存档/axolotl_config.json");
        fs::write(&candidate, b"private content").unwrap();
        #[cfg(windows)]
        junction::create(profiles.join("未命名 存档"), profiles.join("link"))
            .unwrap();
        #[cfg(unix)]
        std::os::unix::fs::symlink(
            profiles.join("未命名 存档"),
            profiles.join("link"),
        )
        .unwrap();
        assert_eq!(count_configs(&profiles).unwrap(), Some(1));
        assert_eq!(fs::read(&candidate).unwrap(), b"private content");
    }

    #[tokio::test]
    async fn checks_committed_wal_rows_without_creating_source_sidecars() {
        let root = tempfile::tempdir().unwrap();
        let source = root.path().join("online.db");
        let mut writer = SqliteConnection::connect_with(
            &SqliteConnectOptions::new()
                .filename(&source)
                .create_if_missing(true)
                .journal_mode(SqliteJournalMode::Wal),
        )
        .await
        .unwrap();
        sqlx::raw_sql("CREATE TABLE instances(id TEXT); INSERT INTO instances VALUES ('one'), ('two');")
            .execute(&mut writer).await.unwrap();
        let copy = root.path().join("离线 副本.db");
        let wal = copy.with_extension("db-wal");
        let shm = copy.with_extension("db-shm");
        fs::copy(&source, &copy).unwrap();
        fs::copy(source.with_extension("db-wal"), &wal).unwrap();
        let before = (fs::read(&copy).unwrap(), fs::read(&wal).unwrap());
        writer.close().await.unwrap();

        assert_eq!(inspect(&copy).await.unwrap(), Some(2));
        assert_eq!((fs::read(&copy).unwrap(), fs::read(&wal).unwrap()), before);
        assert!(!shm.exists());
        assert_eq!(inspect(&source).await.unwrap(), Some(2));
        assert!(!source.with_extension("db-shm").exists());
        assert!(!source.with_extension("db-wal").exists());
    }

    #[tokio::test]
    async fn missing_unknown_corrupt_and_hot_databases_are_not_zero_counts() {
        let root = tempfile::tempdir().unwrap();
        let path = root.path().join("app.db");
        assert!(inspect(&path).await.is_err());
        assert!(!path.exists());
        fs::write(&path, []).unwrap();
        assert_eq!(inspect(&path).await.unwrap(), None);
        fs::write(&path, b"damaged").unwrap();
        assert!(inspect(&path).await.is_err());
        fs::write(&path, []).unwrap();
        fs::write(path.with_extension("db-journal"), b"pending").unwrap();
        assert!(inspect(&path).await.is_err());
    }
}
