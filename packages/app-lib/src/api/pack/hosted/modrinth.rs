//! Resolve approved Modrinth references into the same verified cache used by hosted files.
use super::*;
use crate::util::fetch::{ContentValidation, verify_file};
use futures::TryStreamExt;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ModrinthFile {
    pub path: String,
    pub size: u64,
    pub sha1: String,
    pub sha512: String,
    pub downloads: Vec<String>,
    #[serde(default)]
    pub preserve: bool,
}

fn allowed_url(value: &str) -> bool {
    url::Url::parse(value).is_ok_and(|url| {
        url.scheme() == "https"
            && matches!(
                url.host_str(),
                Some(
                    "cdn.modrinth.com"
                        | "github.com"
                        | "raw.githubusercontent.com"
                        | "gitlab.com"
                )
            )
            && url.username().is_empty()
            && url.password().is_none()
            && url.port().is_none()
            && url.fragment().is_none()
    })
}

pub(super) fn validate_manifest(manifest: &Manifest) -> crate::Result<()> {
    match manifest.schema_version {
        1 if manifest.modrinth.is_empty() => return validate(&manifest.files),
        2 if manifest.format == "modrinth"
            && !manifest.modrinth.is_empty()
            && manifest.external.is_empty() => {}
        _ => return Err(invalid("不支持的整合包清单，请更新启动器")),
    }
    validate(&manifest.files)?;
    validate_layout(
        manifest
            .files
            .iter()
            .map(|f| (f.path.as_str(), f.size))
            .chain(manifest.modrinth.iter().map(|f| (f.path.as_str(), f.size))),
    )?;
    for file in &manifest.modrinth {
        if file.sha1.len() != 40
            || file.sha512.len() != 128
            || !file
                .sha1
                .bytes()
                .chain(file.sha512.bytes())
                .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
            || !(1..=8).contains(&file.downloads.len())
            || !file.downloads.iter().all(|url| allowed_url(url))
            || matches!(
                file.path
                    .split('/')
                    .next()
                    .unwrap_or_default()
                    .to_ascii_lowercase()
                    .as_str(),
                "versions" | "libraries" | "assets"
            )
        {
            return Err(invalid(format!(
                "无效的 Modrinth 文件信息：{}",
                file.path
            )));
        }
    }
    Ok(())
}

impl ModrinthFile {
    fn integrity(&self) -> Integrity {
        Integrity {
            size: Some(self.size),
            sha1: Some(self.sha1.clone()),
            sha512: Some(self.sha512.clone()),
            content: if self.path.to_ascii_lowercase().ends_with(".jar") {
                ContentValidation::Jar
            } else {
                ContentValidation::None
            },
            ..Default::default()
        }
    }

    pub(super) fn request(&self, sha256: Option<String>) -> DownloadRequest {
        DownloadRequest::new(&self.downloads[0], ResourceClass::Modpack)
            .with_candidate_urls(self.downloads.iter().skip(1).cloned())
            .with_http1_segmented_download(false)
            .with_integrity(Integrity {
                sha256,
                ..self.integrity()
            })
    }

    // The general downloader permits a size mismatch if a hash matches.
    // Hosted manifests also use the declared length for their install limits.
    pub(super) fn check_size(&self, actual: u64) -> crate::Result<()> {
        if actual != self.size {
            return Err(invalid(format!(
                "Modrinth 文件大小不匹配：{}",
                self.path
            )));
        }
        Ok(())
    }

    async fn resolve_cached(
        &self,
        source: &Path,
        cache: &Path,
    ) -> crate::Result<PackFile> {
        self.check_size(tokio::fs::metadata(source).await?.len())?;
        let sha256 = hash(source)
            .await?
            .ok_or_else(|| invalid("Modrinth 文件不存在"))?;
        let object = target(cache, &sha256)?;
        local_mods::cache_external(
            source,
            &object,
            &Integrity {
                sha256: Some(sha256.clone()),
                ..self.integrity()
            },
        )
        .await?;
        Ok(PackFile {
            mod_ids: if tagged::is_mod_path(&self.path) {
                tagged::mod_ids(object).await?
            } else {
                Vec::new()
            },
            external: None,
            path: self.path.clone(),
            sha256,
            size: self.size,
            force: true,
            preserve: self.preserve,
        })
    }
}

pub(super) async fn resolve(
    refs: &[ModrinthFile],
    previous: Option<&Binding>,
    root: &Path,
    cache: &Path,
    local: &mut local_mods::LocalMods,
    progress: &PackProgress,
    state: &State,
) -> crate::Result<(Vec<PackFile>, u64)> {
    let mut previous_objects = BTreeMap::new();
    if let Some(binding) = previous {
        validate(&binding.files)?;
        validate(&binding.resolved_external)?;
        for file in binding.files.iter().chain(&binding.resolved_external) {
            previous_objects.insert(file.path.as_str(), file.sha256.as_str());
        }
    }
    let mut jobs = Vec::new();
    let mut total = 0;
    for (index, file) in refs.iter().enumerate() {
        progress.update(
            index as u64,
            refs.len() as u64,
            &format!("正在检查 Modrinth 文件 · {}", file.path),
            false,
        );
        let live = target(root, &file.path)?;
        let integrity = file.integrity();
        // The staging name survives interrupted installs. Duplicate content shares
        // the downloader's destination lock and integrity checks.
        let staged = target(cache, &format!("mr-{}", file.sha512))?;
        let prior = previous_objects
            .get(file.path.as_str())
            .map(|sha256| target(cache, sha256))
            .transpose()?;
        let (source, missing) = if let Some(object) = prior
            && verify_file(&object, &integrity).await.is_ok()
        {
            (object, false)
        } else if verify_file(&live, &integrity).await.is_ok() {
            (live, false)
        } else {
            let missing = !local.stage(&staged, &integrity).await?;
            (staged, missing)
        };
        if missing {
            total += file.size;
        }
        jobs.push((file, source, missing));
    }
    let concurrency = crate::api::settings::get()
        .await?
        .effective_max_concurrent_downloads()
        .clamp(1, MAX_HOSTED_CONCURRENT_FILES);
    let bytes = std::sync::Mutex::new(progress::DownloadBytes::new(jobs.len()));
    // Construct concrete futures before buffering. A lazy iterator over
    // borrowed manifest entries can make the enclosing Tauri command !Send.
    let mut transfers = Vec::with_capacity(jobs.len());
    for (index, (file, source, missing)) in jobs.into_iter().enumerate() {
        let bytes = &bytes;
        transfers.push(async move {
            if missing {
                let mut on_progress = |received: u64, _total: u64| {
                    let current = bytes
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner())
                        .update(index, received, file.size);
                    progress.download(current, total, &file.path, false);
                    futures::future::ready(Ok(())).boxed()
                };
                download_to_path(
                    file.request(None),
                    &source,
                    &state.fetch_semaphore,
                    Some(&mut on_progress),
                )
                .await
                .map_err(|error| {
                    error.with_context(format!(
                        "下载 Modrinth 文件失败：{}",
                        file.path
                    ))
                })?;
            }
            let resolved = file.resolve_cached(&source, cache).await?;
            Ok::<_, crate::Error>((index, resolved))
        });
    }
    let mut resolved: Vec<_> = stream::iter(transfers)
        .buffer_unordered(concurrency)
        .try_collect()
        .await?;
    resolved.sort_unstable_by_key(|(index, _)| *index);
    Ok((resolved.into_iter().map(|(_, file)| file).collect(), total))
}

// A failed hosted download or interrupted install must keep verified external
// staging files available for the next attempt.
pub(super) async fn clear_staging(refs: &[ModrinthFile], cache: &Path) {
    for file in refs {
        if let Ok(path) = target(cache, &format!("mr-{}", file.sha512)) {
            let _ = tokio::fs::remove_file(path).await;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hosted_sync_can_run_on_the_desktop_executor() {
        fn assert_send(_: impl Send) {}
        assert_send(synchronize("test"));
    }

    fn manifest() -> Manifest {
        serde_json::from_value(serde_json::json!({
            "schemaVersion":2, "name":"Pack", "version":"1.6.2", "format":"modrinth",
            "runtime":{"gameVersion":"1.21.1","loader":"vanilla"}, "files":[],
            "modrinth":[{
                "path":"config/example.txt","size":3,"preserve":false,
                "sha1":"a9993e364706816aba3e25717850c26c9cd0d89d",
                "sha512":"ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
                "downloads":["https://cdn.modrinth.com/file","https://github.com/file"]
            }]
        })).unwrap()
    }

    #[test]
    fn versions_layout_and_sources_are_checked_before_downloading() {
        validate_manifest(&super::super::tests::test_publication().manifest)
            .unwrap();
        let mut pack = manifest();
        validate_manifest(&pack).unwrap();
        pack.schema_version = 1;
        assert!(validate_manifest(&pack).is_err());
        pack.schema_version = 2;
        let mut other = pack.modrinth[0].clone();
        other.path = "CONFIG".into();
        pack.modrinth.push(other);
        assert!(validate_manifest(&pack).is_err());
        pack.modrinth.pop();
        for bad in [
            "http://cdn.modrinth.com/file",
            "https://cdn.modrinth.com.evil.invalid/file",
            "https://user@github.com/file",
            "https://localhost/file",
        ] {
            pack.modrinth[0].downloads[1] = bad.to_owned();
            assert!(validate_manifest(&pack).is_err());
        }
        pack.modrinth[0].downloads.clear();
        assert!(validate_manifest(&pack).is_err());
    }

    #[test]
    fn external_request_keeps_mirrors_and_integrity_without_site_auth() {
        let mut file = manifest().modrinth.remove(0);
        file.path = "mods/example.jar".into();
        let request = file.request(None);
        assert_eq!(request.url, file.downloads[0]);
        assert_eq!(request.candidate_urls, file.downloads[1..]);
        assert!(request.header.is_none());
        assert_eq!(request.integrity.sha1.as_ref(), Some(&file.sha1));
        assert_eq!(request.integrity.sha512.as_ref(), Some(&file.sha512));
        assert_eq!(request.integrity.content, ContentValidation::Jar);
        assert_eq!(request.integrity.size, Some(3));
    }

    #[cfg(not(feature = "tauri"))]
    #[tokio::test]
    async fn resolves_mirror_without_auth_and_reuses_verified_content() {
        use tokio::io::AsyncWriteExt;
        let state = crate::state::test_fixtures::global_state().await;
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let cache = root.join(".starlight-pack-cache");
        std::fs::create_dir(&cache).unwrap();
        crate::event::EventState::init().await.unwrap();
        let progress = PackProgress::new("modrinth-test", "Hybrid pack")
            .await
            .unwrap();
        let mut local = local_mods::LocalMods::new(root);
        let listener =
            tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        // Exercise the transport with a loopback fixture after checking the real
        // manifest separately. Production manifests only allow HTTPS providers.
        let mut pack = manifest();
        validate_manifest(&pack).unwrap();
        pack.modrinth[0].downloads =
            vec![format!("{base}/missing"), format!("{base}/mirror")];
        let server = tokio::spawn(async move {
            for (path, status, body) in [
                ("/missing", "404 Not Found", ""),
                ("/mirror", "200 OK", "abc"),
            ] {
                let (mut socket, _) = listener.accept().await.unwrap();
                let mut buf = Vec::new();
                while !buf.ends_with(b"\r\n\r\n") {
                    buf.push(socket.read_u8().await.unwrap());
                }
                let headers =
                    String::from_utf8(buf).unwrap().to_ascii_lowercase();
                assert!(
                    headers.starts_with(&format!("get {path} ")),
                    "{headers}"
                );
                assert!(!headers.contains("authorization:"));
                let response = format!(
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
                socket.write_all(response.as_bytes()).await.unwrap();
            }
        });
        let (files, downloaded) = resolve(
            &pack.modrinth,
            None,
            root,
            &cache,
            &mut local,
            &progress,
            &state,
        )
        .await
        .unwrap();
        server.await.unwrap();
        clear_staging(&pack.modrinth, &cache).await;
        assert_eq!(downloaded, 3);
        assert_eq!(files[0].path, "config/example.txt");
        let live = root.join(&files[0].path);
        assert!(!live.exists());
        std::fs::create_dir_all(live.parent().unwrap()).unwrap();
        std::fs::copy(cache.join(&files[0].sha256), &live).unwrap();
        let (reused, downloaded) = resolve(
            &pack.modrinth,
            None,
            root,
            &cache,
            &mut local,
            &progress,
            &state,
        )
        .await
        .unwrap();
        assert_eq!(files, reused);
        assert_eq!(downloaded, 0);
    }

    #[tokio::test]
    async fn verified_bytes_become_sha256_objects_and_corruption_is_rejected() {
        let temp = tempfile::tempdir().unwrap();
        let cache = temp.path();
        let source = cache.join("input");
        std::fs::write(&source, b"abc").unwrap();
        let file = manifest().modrinth.remove(0);
        let resolved = file.resolve_cached(&source, cache).await.unwrap();
        assert_eq!(resolved.sha256, format!("{:x}", Sha256::digest(b"abc")));
        let object = cache.join(&resolved.sha256);
        assert_eq!(std::fs::read(&object).unwrap(), b"abc");
        std::fs::write(&object, b"bad").unwrap();
        file.resolve_cached(&source, cache).await.unwrap();
        assert_eq!(std::fs::read(&object).unwrap(), b"abc");
        for i in 0..3 {
            let mut bad = file.clone();
            match i {
                0 => bad.sha1 = "0".repeat(40),
                1 => bad.sha512 = "0".repeat(128),
                _ => bad.size = 4,
            }
            assert!(bad.resolve_cached(&source, cache).await.is_err());
        }
    }
}
