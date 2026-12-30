// SPDX-License-Identifier: GPL-3.0-only

//! On Windows the single-instance plugin creates its mutex before its message
//! window. Serialize plugin setup so a simultaneous launch can find the window
//! and forward its arguments instead of initializing a second launcher.

use std::fs::{File, TryLockError};
use std::io;
use std::path::Path;
use std::time::{Duration, Instant};

pub(super) fn acquire(identifier: &str) -> Option<File> {
    let path = std::env::temp_dir().join(format!("{identifier}.startup.lock"));
    // This is a short startup gate. The database still has its own mandatory
    // ownership check, including when the temp directory is unavailable.
    lock(&path, Duration::from_secs(5))
        .inspect_err(|error| {
            tracing::warn!(%error, "Could not serialize single-instance setup");
        })
        .ok()
}

fn lock(path: &Path, timeout: Duration) -> io::Result<File> {
    let file = File::options()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path)?;
    let start = Instant::now();
    loop {
        match file.try_lock() {
            Ok(()) => return Ok(file),
            Err(TryLockError::WouldBlock) if start.elapsed() < timeout => {
                std::thread::sleep(Duration::from_millis(20));
            }
            Err(error) => return Err(error.into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn simultaneous_launches_wait_only_for_plugin_setup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("startup.lock");
        let first = lock(&path, Duration::ZERO).unwrap();
        assert_eq!(
            lock(&path, Duration::ZERO).unwrap_err().kind(),
            io::ErrorKind::WouldBlock
        );
        let release = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(60));
            drop(first);
        });
        let second = lock(&path, Duration::from_secs(2)).unwrap();
        release.join().unwrap();
        drop(second);
        assert!(lock(&path, Duration::ZERO).is_ok());
    }
}
