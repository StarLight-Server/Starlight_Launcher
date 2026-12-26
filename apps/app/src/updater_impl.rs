// SPDX-FileCopyrightText: Rinth, Inc. and Modrinth contributors
// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

use crate::api::Result;
use crate::update_policy::{
    UpdateTarget, is_remote_newer, is_rollback, requires_update,
};
use futures::StreamExt;
use semver::Version;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::sync::{Arc, Mutex};
use tauri::http::HeaderValue;
use tauri::http::header::ACCEPT;
use tauri::{Manager, ResourceId, Runtime, Webview};
use tauri_plugin_http::reqwest;
use tauri_plugin_http::reqwest::ClientBuilder;
use tauri_plugin_updater::{Error, Update, UpdaterExt};
use theseus::{
    LoadingBarType, emit_loading, init_loading, launcher_user_agent,
};
use tokio::time::Instant;
use url::Url;

const STARLIGHT_UPDATE_LATEST_URL: &str =
    "https://skin.starlight.cool/starlight/launcher/latest";
const STARLIGHT_UPDATE_VERSIONS_URL: &str =
    "https://skin.starlight.cool/starlight/launcher/versions";
const STARLIGHT_UPDATE_BASE_URL: &str = "https://skin.starlight.cool/";

// The updater plugin builds `Update` with no request timeout, so a stalled
// connection would hang the download forever. Bound the whole download.
const UPDATE_DOWNLOAD_TIMEOUT: std::time::Duration =
    std::time::Duration::from_secs(15 * 60);

// ── Shared types ─────────────────────────────────────────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateMetadata {
    rid: ResourceId,
    current_version: String,
    version: String,
    date: Option<String>,
    body: Option<String>,
    published_at: Option<String>,
    force_update: bool,
    rollback: bool,
    raw_json: serde_json::Value,
    install_method: UpdateMethod,
}

#[derive(Default)]
pub struct PendingUpdateData(pub Mutex<UpdateTarget<PendingUpdate>>);

pub struct PendingUpdate(Arc<Update>, Vec<u8>, UpdateMethod);

impl PendingUpdate {
    pub fn downloaded_bytes(&self) -> usize {
        self.1.len()
    }

    pub fn version(&self) -> &str {
        &self.0.version
    }

    pub fn is_portable(&self) -> bool {
        false
    }

    pub fn install(self, restart: bool) -> std::result::Result<(), String> {
        let Self(update, data, method) = self;
        match method {
            UpdateMethod::Apt => {
                let installer =
                    method.package_installer().expect("apt package");
                tauri::async_runtime::block_on(install_linux_package(
                    installer, data,
                ))
                .map_err(|error| error.to_string())
            }
            UpdateMethod::Updater => (*update)
                .clone()
                .restart_after_install(restart)
                .install(data)
                .map_err(|error| error.to_string()),
            _ => {
                Err("This copy of Starlight Launcher requires a manual update"
                    .into())
            }
        }
    }
}

// StarLight publishes signed platform archives and a separately hashed deb.
// Never feed an installer for a different bundle to a portable or rpm install.
fn supported_update_method(
    method: UpdateMethod,
    portable: bool,
) -> UpdateMethod {
    if portable || method == UpdateMethod::Rpm {
        UpdateMethod::Manual
    } else {
        method
    }
}

fn install_method<R: Runtime>(webview: &Webview<R>) -> UpdateMethod {
    supported_update_method(
        *webview.state::<UpdateMethod>(),
        crate::portable::is_portable_mode(),
    )
}

// ── Update Server API types ─────────────────────────────────────

#[derive(Deserialize)]
struct VersionsResponse {
    versions: Vec<VersionEntry>,
}

#[derive(Deserialize)]
struct VersionEntry {
    version: String,
    artifacts: Vec<ArtifactEntry>,
}

#[derive(Deserialize)]
struct ArtifactEntry {
    kind: String,
    #[serde(default)]
    variant: Option<String>,
    platform: String,
    architecture: String,
    #[serde(default)]
    relative_path: Option<String>,
    #[serde(default)]
    download_url: Option<String>,
    #[serde(default)]
    sha256: Option<String>,
    #[serde(default)]
    size: u64,
}

/// The .deb asset for an apt-managed Linux update, from the Update Server
/// catalog (`/api/versions`). The deb has no minisign signature, so its
/// integrity is verified with the catalog's sha256 and size instead.
struct AptDebAsset {
    url: Url,
    sha256: String,
    size: u64,
}

async fn fetch_apt_deb_asset(version: &str) -> Result<AptDebAsset> {
    let response = ClientBuilder::new()
        .user_agent(launcher_user_agent())
        .timeout(UPDATE_DOWNLOAD_TIMEOUT)
        .build()?
        .get(STARLIGHT_UPDATE_VERSIONS_URL)
        .send()
        .await?;

    if !response.status().is_success() {
        return Err(Error::Network(format!(
            "Failed to fetch update catalog: {}",
            response.status()
        ))
        .into());
    }

    let catalog: VersionsResponse = response.json().await?;
    let release = catalog
        .versions
        .iter()
        .find(|entry| entry.version == version)
        .ok_or_else(|| {
            theseus::Error::from(theseus::ErrorKind::OtherError(format!(
                "Update catalog has no entry for version {version}"
            )))
        })?;

    let arch = std::env::consts::ARCH;
    let artifact = release
        .artifacts
        .iter()
        .find(|entry| {
            entry.kind == "installer"
                && entry.variant.as_deref() == Some("deb")
                && entry.platform == "linux"
                && entry.architecture == arch
        })
        .ok_or_else(|| {
            theseus::Error::from(theseus::ErrorKind::OtherError(format!(
                "Update catalog has no deb artifact for {version} on {arch}"
            )))
        })?;

    let sha256 = artifact.sha256.clone().ok_or_else(|| {
        theseus::Error::from(theseus::ErrorKind::OtherError(format!(
            "Update catalog has no sha256 for the deb artifact of {version}"
        )))
    })?;

    let url = artifact_download_url(artifact)?;

    Ok(AptDebAsset {
        url,
        sha256,
        size: artifact.size,
    })
}

fn artifact_download_url(artifact: &ArtifactEntry) -> Result<Url> {
    let base = Url::parse(STARLIGHT_UPDATE_BASE_URL)
        .map_err(|error| Error::Network(error.to_string()))?;
    let url = if let Some(url) = artifact.download_url.as_deref() {
        Url::parse(url)
    } else if let Some(path) = artifact.relative_path.as_deref() {
        base.join(path)
    } else {
        return Err(Error::Network(
            "Update catalog artifact has no download URL".to_string(),
        )
        .into());
    }
    .map_err(|error| Error::Network(error.to_string()))?;
    if url.scheme() != "https"
        || !url.username().is_empty()
        || url.password().is_some()
        || (artifact.download_url.is_none() && url.origin() != base.origin())
    {
        return Err(
            Error::Network("Invalid update artifact URL".to_string()).into()
        );
    }
    Ok(url)
}

// ── Updater plugin helpers ───────────────────────────────────────

fn update_channel(channel: &str) -> Result<&str> {
    match channel {
        "release" | "beta" => Ok(channel),
        _ => Err(theseus::Error::from(theseus::ErrorKind::OtherError(
            format!("Unknown update channel: {channel}"),
        ))
        .into()),
    }
}

fn update_platform() -> Result<&'static str> {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("windows", "x86_64") => Ok("windows-x86_64"),
        ("linux", "x86_64") => Ok("linux-x86_64"),
        ("linux", "aarch64") => Ok("linux-aarch64"),
        ("macos", "x86_64") => Ok("darwin-x86_64"),
        ("macos", "aarch64") => Ok("darwin-aarch64"),
        (os, arch) => {
            Err(theseus::Error::from(theseus::ErrorKind::OtherError(format!(
                "Unsupported updater platform: {os}-{arch}"
            )))
            .into())
        }
    }
}

fn update_endpoint() -> Result<Url> {
    Url::parse(STARLIGHT_UPDATE_LATEST_URL).map_err(|error| {
        theseus::Error::from(theseus::ErrorKind::OtherError(error.to_string()))
            .into()
    })
}

/// The Windows updater launches the NSIS installer and exits with
/// `std::process::exit(0)` without returning to the `Exit` handler. The
/// plugin's hook is the last point where the database can be closed cleanly.
fn close_database_before_installer() {
    if let Some(state) = theseus::State::get_if_initialized()
        && let Err(error) =
            tauri::async_runtime::block_on(state.finish_database_session())
    {
        tracing::warn!(
            %error,
            "Could not record a clean database shutdown before the Windows installer"
        );
    }
}

/// Build the platform-updater with the given endpoints and run a check.
async fn check_with_endpoints<R: Runtime>(
    webview: &Webview<R>,
    channel: &str,
) -> Result<Option<Update>> {
    let channel = update_channel(channel)?;
    let platform = update_platform()?;
    let current_version =
        webview.app_handle().package_info().version.to_string();
    let app_handle = webview.app_handle().clone();
    let mut updater = webview
        .updater_builder()
        .endpoints(vec![update_endpoint()?])?
        .header("Accept", "application/json")?
        .header("X-Axolotl-Channel", channel)?
        .header("X-Axolotl-Platform", platform)?
        .header("X-Axolotl-Version", current_version)?
        .version_comparator(|current, release| {
            requires_update(&current, &release.version)
        })
        .on_before_exit(move || {
            close_database_before_installer();
            // The plugin's default hook clears Tauri's resource tables before
            // the installer takes over. Replacing it to close the database
            // would drop that cleanup; run it last, after which no Tauri API
            // may be used.
            app_handle.cleanup_before_exit();
        });

    #[cfg(target_os = "windows")]
    {
        let install_dir = std::env::current_exe()
            .map_err(|error| {
                theseus::Error::from(theseus::ErrorKind::OtherError(format!(
                    "Failed to resolve current executable: {error}"
                )))
            })?
            .parent()
            .ok_or_else(|| {
                theseus::Error::from(theseus::ErrorKind::OtherError(
                    "Current executable has no parent directory".to_string(),
                ))
            })?
            .to_path_buf();

        tracing::debug!(
            install_dir = %install_dir.display(),
            "Using current executable directory for Windows app updates"
        );
        updater = updater.installer_arg(format!(
            "/INSTALL_DIR=\"{}\"",
            install_dir.display()
        ));
    }

    let updater = updater.build()?;
    updater.check().await.map_err(Into::into)
}

/// Check the updater manifest through the configured Update Server endpoint.
async fn check_with_updater<R: Runtime>(
    webview: &Webview<R>,
    channel: &str,
) -> Result<Option<UpdateMetadata>> {
    let pending_data = webview.state::<PendingUpdateData>();
    let revision = pending_data.0.lock().unwrap().begin_check();
    let checked = check_with_endpoints(webview, channel).await?;
    let checked = match checked {
        Some(update) => Some(update),
        // Beta-channel clients also graduate to final releases: the release
        // channel's latest outranks the current prerelease once a final
        // version ships, even though the server keys `latest` per channel.
        None if channel == "beta" => {
            match check_with_endpoints(webview, "release").await {
                Ok(Some(release_update)) => {
                    let current =
                        webview.app_handle().package_info().version.clone();
                    let release_version = semver::Version::parse(
                        &release_update.version,
                    )
                    .map_err(|error| {
                        theseus::Error::from(theseus::ErrorKind::OtherError(
                            format!(
                                "Invalid release-channel version '{}': {error}",
                                release_update.version
                            ),
                        ))
                    })?;
                    if is_remote_newer(&current, &release_version) {
                        Some(release_update)
                    } else {
                        None
                    }
                }
                Ok(None) => None,
                // The release-channel probe is best-effort: report "no update"
                // rather than failing a check that succeeded on the beta channel.
                Err(error) => {
                    tracing::warn!(
                        "Release-channel graduation probe failed: {error}"
                    );
                    None
                }
            }
        }
        None => None,
    };
    if !pending_data.0.lock().unwrap().select_checked(
        revision,
        checked.as_ref().map(|update| update.version.as_str()),
    ) {
        return Err(theseus::Error::from(theseus::ErrorKind::OtherError(
            "A newer launcher update check superseded this response"
                .to_string(),
        ))
        .into());
    }
    let Some(mut update) = checked else {
        return Ok(None);
    };
    update.timeout = Some(UPDATE_DOWNLOAD_TIMEOUT);

    // On Debian and derivatives the plugin's minisign signature check cannot
    // validate the unsigned .deb, so point the download at the deb from the
    // Update Server catalog instead of the AppImage artifact. Its integrity
    // is verified with the catalog's sha256/size during the download.
    let install_method = install_method(webview);
    if install_method == UpdateMethod::Apt {
        update.download_url = fetch_apt_deb_asset(&update.version).await?.url;
    }

    let published_at = update
        .raw_json
        .get("published_at")
        .and_then(serde_json::Value::as_str)
        .map(str::to_owned);
    let force_update = update
        .raw_json
        .get("force_update")
        .and_then(serde_json::Value::as_bool)
        .unwrap_or(false);
    let current_parsed =
        Version::parse(&update.current_version).map_err(Error::from)?;
    let target_parsed = Version::parse(&update.version).map_err(Error::from)?;
    let metadata = UpdateMetadata {
        rollback: is_rollback(&current_parsed, &target_parsed),
        rid: webview.resources_table().add(update.clone()),
        current_version: update.current_version.clone(),
        version: update.version.clone(),
        date: None,
        body: update.body.clone(),
        published_at,
        force_update,
        raw_json: update.raw_json,
        install_method,
    };

    Ok(Some(metadata))
}

// ── Tauri commands ───────────────────────────────────────────────

#[tracing::instrument(skip_all, level = "info")]
#[tauri::command]
pub async fn check_app_update<R: Runtime>(
    webview: Webview<R>,
    channel: String,
) -> Result<Option<UpdateMetadata>> {
    check_with_updater(&webview, &channel).await
}

// Reimplementation of Update::download mostly, minus the actual download part
#[tracing::instrument(skip_all, level = "info")]
#[tauri::command]
pub async fn get_update_size<R: Runtime>(
    webview: Webview<R>,
    rid: ResourceId,
) -> Result<Option<u64>> {
    let update = webview.resources_table().get::<Update>(rid)?;

    let mut headers = update.headers.clone();
    if !headers.contains_key(ACCEPT) {
        headers.insert(
            ACCEPT,
            HeaderValue::from_static("application/octet-stream"),
        );
    }

    let mut request = ClientBuilder::new().user_agent(launcher_user_agent());
    if let Some(timeout) = update.timeout {
        request = request.timeout(timeout);
    }
    if let Some(ref proxy) = update.proxy {
        let proxy = reqwest::Proxy::all(proxy.as_str())?;
        request = request.proxy(proxy);
    }
    let response = request
        .build()?
        .head(update.download_url.clone())
        .headers(headers)
        .send()
        .await?;

    if !response.status().is_success() {
        return Err(Error::Network(format!(
            "Download request failed with status: {}",
            response.status()
        ))
        .into());
    }

    let content_length = response
        .headers()
        .get("Content-Length")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse().ok());

    Ok(content_length)
}

#[tracing::instrument(skip_all, level = "info")]
#[tauri::command]
pub async fn enqueue_update_for_installation<R: Runtime>(
    webview: Webview<R>,
    rid: ResourceId,
) -> Result<()> {
    let pending_data = webview.state::<PendingUpdateData>().inner();

    let update = webview.resources_table().get::<Update>(rid)?;

    if !pending_data.0.lock().unwrap().is_selected(&update.version) {
        return Err(theseus::Error::from(theseus::ErrorKind::OtherError(
            "The server-selected launcher version changed; check for updates again".to_string(),
        )).into());
    }

    let progress = init_loading(
        LoadingBarType::LauncherUpdate {
            version: update.version.clone(),
            current_version: update.current_version.clone(),
        },
        1.0,
        "Downloading update...",
    )
    .await?;

    let download_start = Instant::now();
    let method = install_method(&webview);
    if method == UpdateMethod::Manual {
        return Err(Error::Network(
            "A manual launcher update is required".into(),
        )
        .into());
    }
    let update_data = if method == UpdateMethod::Apt {
        // The .deb carries no minisign signature, so the plugin's signed
        // download cannot be used. Fetch the catalog entry and verify the
        // downloaded bytes against its sha256 and size instead.
        let asset = fetch_apt_deb_asset(&update.version).await?;

        let mut headers = update.headers.clone();
        if !headers.contains_key(ACCEPT) {
            headers.insert(
                ACCEPT,
                HeaderValue::from_static("application/octet-stream"),
            );
        }

        let mut request =
            ClientBuilder::new().user_agent(launcher_user_agent());
        if let Some(timeout) = update.timeout {
            request = request.timeout(timeout);
        }
        if let Some(ref proxy) = update.proxy {
            let proxy = reqwest::Proxy::all(proxy.as_str())?;
            request = request.proxy(proxy);
        }
        let response = request
            .build()?
            .get(update.download_url.clone())
            .headers(headers)
            .send()
            .await?;

        if !response.status().is_success() {
            return Err(Error::Network(format!(
                "Download request failed with status: {}",
                response.status()
            ))
            .into());
        }

        let total_size = response.content_length().unwrap_or(asset.size);
        let mut buffer = Vec::new();
        let mut stream = response.bytes_stream();
        while let Some(chunk) = stream.next().await {
            let chunk = chunk?;
            if (buffer.len() as u64).saturating_add(chunk.len() as u64)
                > asset.size
            {
                return Err(Error::Network(
                    "Downloaded deb exceeds catalog size".into(),
                )
                .into());
            }
            buffer.extend_from_slice(&chunk);
            if total_size > 0 {
                if let Err(e) = emit_loading(
                    &progress,
                    chunk.len() as f64 / total_size as f64,
                    None,
                ) {
                    tracing::error!(
                        "Failed to update download progress bar: {e}"
                    );
                }
            }
        }

        if buffer.len() as u64 != asset.size {
            return Err(theseus::Error::from(theseus::ErrorKind::OtherError(
                format!(
                    "Downloaded deb size mismatch: expected {}, got {}",
                    asset.size,
                    buffer.len()
                ),
            ))
            .into());
        }

        let digest = Sha256::digest(&buffer);
        let digest_hex = digest
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect::<String>();
        if digest_hex != asset.sha256 {
            return Err(theseus::Error::from(theseus::ErrorKind::OtherError(
                "Downloaded deb sha256 mismatch".to_string(),
            ))
            .into());
        }

        buffer
    } else {
        update
            .download(
                |chunk_size, total_size| {
                    let Some(total_size) = total_size else {
                        return;
                    };
                    if let Err(e) = emit_loading(
                        &progress,
                        chunk_size as f64 / total_size as f64,
                        None,
                    ) {
                        tracing::error!(
                            "Failed to update download progress bar: {e}"
                        );
                    }
                },
                || {},
            )
            .await?
    };
    let download_duration = download_start.elapsed();
    tracing::info!("Downloaded update in {download_duration:?}");

    let version = update.version.clone();
    if !pending_data
        .0
        .lock()
        .unwrap()
        .enqueue(&version, PendingUpdate(update, update_data, method))
    {
        return Err(theseus::Error::from(theseus::ErrorKind::OtherError(
            "The server-selected launcher version changed during download"
                .to_string(),
        ))
        .into());
    }

    Ok(())
}

#[tracing::instrument(skip_all, level = "info")]
#[tauri::command]
pub fn remove_enqueued_update<R: Runtime>(webview: Webview<R>) {
    let pending_data = webview.state::<PendingUpdateData>().inner();
    let mut pending = pending_data.0.lock().unwrap();
    pending.clear();
}

/// How this install applies a launcher update.
///
/// It follows the bundle the running binary was installed from, not the
/// distribution it runs on: an AppImage on Ubuntu replaces itself like on any
/// other distribution, and only a .deb that dpkg tracks goes through apt.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum UpdateMethod {
    /// The updater plugin applies the update (Windows, macOS, AppImage).
    Updater,
    /// apt installs the new .deb over the package that owns this binary.
    Apt,
    /// rpm upgrades the package that owns this binary.
    Rpm,
    /// This copy cannot update itself: a package without the tools to
    /// reinstall it (no pkexec, or a .deb converted for pacman), an unpacked
    /// AppImage, or a build that is not an official bundle (source builds,
    /// Flatpak, distribution packages). The launcher only reports updates.
    Manual,
}

/// Package name of the launcher in both the .deb and the .rpm: the Tauri
/// bundler kebab-cases the product name ("Starlight Launcher").
const PACKAGE_NAME: &str = "starlight-launcher";

/// The package manager command that installs an update package.
pub struct PackageInstaller {
    /// Catalog installer variant, which is also the file extension.
    variant: &'static str,
    program: &'static str,
    args: &'static [&'static str],
}

/// What the Linux host offers for updating a packaged install.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
struct LinuxHost {
    /// dpkg lists this executable as a file of [`PACKAGE_NAME`].
    dpkg_owns_exe: bool,
    /// The rpm database lists this executable as a file of a package.
    rpm_owns_exe: bool,
    apt: bool,
    pkexec: bool,
}

impl UpdateMethod {
    /// How a package install applies an update; `None` when the updater
    /// plugin does.
    pub fn package_installer(self) -> Option<PackageInstaller> {
        match self {
            Self::Updater | Self::Manual => None,
            Self::Apt => Some(PackageInstaller {
                variant: "deb",
                program: "apt",
                args: &["install", "-y"],
            }),
            Self::Rpm => Some(PackageInstaller {
                variant: "rpm",
                program: "rpm",
                args: &["--upgrade"],
            }),
        }
    }

    /// Detects the update method once at startup; the install source does
    /// not change while the launcher runs.
    pub fn detect() -> Self {
        #[cfg(target_os = "linux")]
        {
            let bundle = tauri::utils::platform::bundle_type();
            let in_appimage = std::env::var_os("APPIMAGE")
                .is_some_and(|path| !path.is_empty());
            let method =
                linux_update_method(bundle.as_ref(), in_appimage, || {
                    probe_linux_host(bundle.as_ref())
                });
            tracing::info!(
                ?bundle,
                ?method,
                "Selected the launcher update method"
            );
            method
        }
        #[cfg(not(target_os = "linux"))]
        {
            Self::Updater
        }
    }
}

/// Picks the update method for the Linux bundle this binary was installed
/// from. `in_appimage` is whether the AppImage runtime named the file to
/// replace (`$APPIMAGE`). The host is only probed for package installs.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
fn linux_update_method(
    bundle: Option<&tauri::utils::config::BundleType>,
    in_appimage: bool,
    host: impl FnOnce() -> LinuxHost,
) -> UpdateMethod {
    use tauri::utils::config::BundleType;
    match bundle {
        Some(BundleType::AppImage) if in_appimage => UpdateMethod::Updater,
        Some(BundleType::Deb) => {
            let host = host();
            if host.dpkg_owns_exe && host.apt && host.pkexec {
                UpdateMethod::Apt
            } else {
                UpdateMethod::Manual
            }
        }
        Some(BundleType::Rpm) => {
            let host = host();
            if host.rpm_owns_exe && host.pkexec {
                UpdateMethod::Rpm
            } else {
                UpdateMethod::Manual
            }
        }
        _ => UpdateMethod::Manual,
    }
}

/// Whether a dpkg file list (`/var/lib/dpkg/info/<package>.list`) names the
/// executable.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
fn dpkg_list_contains(list: &str, exe: &std::path::Path) -> bool {
    list.lines().any(|line| std::path::Path::new(line) == exe)
}

#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
const RPM_PROBE_TIMEOUT: std::time::Duration =
    std::time::Duration::from_secs(2);
const RPM_PROBE_REAP_TIMEOUT: std::time::Duration =
    std::time::Duration::from_millis(250);

/// The package database is optional startup metadata. A stalled query must not
/// prevent window creation; the worker owns and reaps only its own probe child.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
async fn bounded_package_probe(
    mut command: tokio::process::Command,
    timeout: std::time::Duration,
) -> bool {
    tokio::spawn(async move {
        let child = command
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .kill_on_drop(true)
            .spawn();
        let Ok(mut child) = child else {
            return false;
        };
        match tokio::time::timeout(timeout, child.wait()).await {
            Ok(Ok(status)) => status.success(),
            result => {
                // `kill` also waits, so use start_kill followed by a separate
                // bounded reap. Tokio retains reaping responsibility on drop.
                let _ = child.start_kill();
                let _ =
                    tokio::time::timeout(RPM_PROBE_REAP_TIMEOUT, child.wait())
                        .await;
                tracing::warn!(
                    ?result,
                    "Package ownership probe failed; using manual updates"
                );
                false
            }
        }
    })
    .await
    .unwrap_or(false)
}

#[cfg(target_os = "linux")]
fn probe_linux_host(
    bundle: Option<&tauri::utils::config::BundleType>,
) -> LinuxHost {
    use tauri::utils::config::BundleType;
    let host_has = |binary: &str| {
        ["/usr/bin", "/bin"]
            .iter()
            .any(|dir| std::path::Path::new(dir).join(binary).exists())
    };
    let exe = std::env::current_exe().ok();
    let dpkg_owns_exe = matches!(bundle, Some(BundleType::Deb))
        && exe.as_deref().is_some_and(|exe| {
            std::fs::read_to_string(format!(
                "/var/lib/dpkg/info/{PACKAGE_NAME}.list"
            ))
            .is_ok_and(|list| dpkg_list_contains(&list, exe))
        });
    let rpm_owns_exe = matches!(bundle, Some(BundleType::Rpm))
        && exe.as_deref().is_some_and(|exe| {
            let mut command = tokio::process::Command::new("rpm");
            command.args(["--query", "--quiet", "--file"]).arg(exe);
            tauri::async_runtime::block_on(bounded_package_probe(
                command,
                RPM_PROBE_TIMEOUT,
            ))
        });
    LinuxHost {
        dpkg_owns_exe,
        rpm_owns_exe,
        apt: host_has("apt"),
        pkexec: host_has("pkexec"),
    }
}

/// Whether this install updates through apt. Kept for the frontend command
/// surface; the decision itself is [`UpdateMethod::detect`].
#[tracing::instrument(skip_all, level = "info")]
#[tauri::command]
pub fn is_apt_linux(method: tauri::State<'_, UpdateMethod>) -> bool {
    *method == UpdateMethod::Apt
}

/// Installs the downloaded package over the install its package manager
/// tracks, prompting for root once via `pkexec`. The package is installed
/// from the absolute path of a temporary file, which is removed afterwards.
pub async fn install_linux_package(
    installer: PackageInstaller,
    data: Vec<u8>,
) -> Result<()> {
    let PackageInstaller {
        variant,
        program,
        args,
    } = installer;
    let output = with_staged_package(variant, data, move |install_path| {
        std::process::Command::new("pkexec")
            .arg(program)
            .args(args)
            .arg(install_path)
            .output()
            .map_err(|error| {
                std::io::Error::new(
                    error.kind(),
                    format!("Could not start pkexec for {program}: {error}"),
                )
            })
    })
    .await?;

    if !output.status.success() {
        return Err(package_update_error(package_install_failure(
            program,
            output.status.code(),
            &output.stderr,
            &output.stdout,
        )));
    }

    Ok(())
}

fn package_update_error(
    message: String,
) -> crate::api::TheseusSerializableError {
    theseus::Error::from(theseus::ErrorKind::OtherError(message)).into()
}

fn package_install_failure(
    program: &str,
    code: Option<i32>,
    stderr: &[u8],
    stdout: &[u8],
) -> String {
    let reason = match code {
        Some(126) => "the authorization request was dismissed",
        Some(127) => {
            "authorization failed or the package manager could not start"
        }
        _ => "the package manager command failed",
    };
    let status = code.map_or_else(
        || "terminated without an exit code".into(),
        |code| format!("exit code {code}"),
    );
    let stderr = String::from_utf8_lossy(stderr);
    let stdout = String::from_utf8_lossy(stdout);
    let detail = [stderr.trim(), stdout.trim()]
        .into_iter()
        .find(|output| !output.is_empty())
        .unwrap_or("No output was reported.");
    format!(
        "{program} installation via pkexec failed ({status}). {reason}. {detail}"
    )
}

/// Owns the private package until the consumer completes. Keeping creation and
/// installation in one worker also preserves it when the async caller is cancelled.
async fn with_staged_package<T: Send + 'static>(
    variant: &'static str,
    data: Vec<u8>,
    install: impl FnOnce(&std::path::Path) -> std::io::Result<T> + Send + 'static,
) -> Result<T> {
    tokio::task::spawn_blocking(move || {
        let directory = tempfile::Builder::new()
            .prefix("axolotl-package-")
            .tempdir()?;
        let path = directory.path().join(format!("update.{variant}"));
        write_package_exclusively(&path, &data)?;
        install(&path)
    })
    .await
    .map_err(|join| {
        package_update_error(format!("Failed to run package updater: {join}"))
    })?
    .map_err(|io| {
        package_update_error(format!(
            "Failed to stage or install update package: {io}"
        ))
    })
}

fn write_package_exclusively(
    path: &std::path::Path,
    data: &[u8],
) -> std::io::Result<()> {
    use std::io::Write;
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options.open(path)?;
    file.write_all(data)?;
    file.sync_all()
}

#[cfg(test)]
mod tests {
    use super::{
        ArtifactEntry, LinuxHost, STARLIGHT_UPDATE_VERSIONS_URL, UpdateMethod,
        artifact_download_url, dpkg_list_contains, linux_update_method,
        supported_update_method, update_endpoint, with_staged_package,
        write_package_exclusively,
    };
    use tauri::utils::config::BundleType;

    #[test]
    fn uses_the_skin_site_manifest_and_download_catalog() {
        assert_eq!(
            update_endpoint().unwrap().as_str(),
            "https://skin.starlight.cool/starlight/launcher/latest"
        );
        assert_eq!(
            STARLIGHT_UPDATE_VERSIONS_URL,
            "https://skin.starlight.cool/starlight/launcher/versions"
        );
        let entry: ArtifactEntry = serde_json::from_value(serde_json::json!({
            "kind":"installer", "variant":"deb", "platform":"linux", "architecture":"x86_64",
            "download_url":"https://skin.starlight.cool/starlight/launcher/files/1.0.6/linux.deb",
            "size": 3800, "sha256":"a".repeat(64)
        })).unwrap();
        assert_eq!(
            artifact_download_url(&entry).unwrap().path(),
            "/starlight/launcher/files/1.0.6/linux.deb"
        );
        let mut relative = ArtifactEntry {
            download_url: None,
            relative_path: Some(
                "/starlight/launcher/files/1.0.6/linux.deb".into(),
            ),
            ..entry
        };
        assert_eq!(
            artifact_download_url(&relative).unwrap().host_str(),
            Some("skin.starlight.cool")
        );
        relative.relative_path = Some("//example.invalid/file".into());
        assert!(artifact_download_url(&relative).is_err());
        relative.download_url = Some("http://example.invalid/file".into());
        assert!(artifact_download_url(&relative).is_err());
    }

    #[test]
    fn unsupported_packages_are_never_installed_as_another_format() {
        for method in [UpdateMethod::Apt, UpdateMethod::Updater] {
            assert_eq!(supported_update_method(method, false), method);
        }
        assert_eq!(
            supported_update_method(UpdateMethod::Updater, true),
            UpdateMethod::Manual
        );
        assert_eq!(
            supported_update_method(UpdateMethod::Rpm, false),
            UpdateMethod::Manual
        );
    }

    fn probe_exit_command(code: u8) -> tokio::process::Command {
        #[cfg(windows)]
        {
            let mut command = tokio::process::Command::new("cmd");
            command.args(["/D", "/C", &format!("exit {code}")]);
            command
        }
        #[cfg(not(windows))]
        {
            let mut command = tokio::process::Command::new("sh");
            command.args(["-c", &format!("exit {code}")]);
            command
        }
    }

    #[tokio::test]
    async fn package_probe_accepts_only_a_successful_owned_child() {
        let timeout = std::time::Duration::from_secs(1);
        assert!(
            super::bounded_package_probe(probe_exit_command(0), timeout).await
        );
        assert!(
            !super::bounded_package_probe(probe_exit_command(7), timeout).await
        );
        assert!(
            !super::bounded_package_probe(
                tokio::process::Command::new(
                    "axolotl-nonexistent-rpm-probe-611fedca"
                ),
                timeout,
            )
            .await
        );
    }

    #[test]
    #[ignore = "subprocess fixture for the bounded startup probe"]
    fn package_probe_stalled_child_fixture() {
        let directory = std::env::var_os("AXOLOTL_TEST_RPM_PROBE_DIRECTORY")
            .expect("only the probe test starts this fixture");
        let directory = std::path::PathBuf::from(directory);
        std::fs::write(directory.join("started"), b"started").unwrap();
        std::thread::sleep(std::time::Duration::from_secs(2));
        std::fs::write(directory.join("completed"), b"must not complete")
            .unwrap();
    }

    #[tokio::test]
    async fn stalled_package_probe_is_killed_and_falls_back_to_manual() {
        let directory = tempfile::tempdir().unwrap();
        let mut command =
            tokio::process::Command::new(std::env::current_exe().unwrap());
        command
            .args([
                "--ignored",
                "--exact",
                "updater_impl::tests::package_probe_stalled_child_fixture",
            ])
            .env("AXOLOTL_TEST_RPM_PROBE_DIRECTORY", directory.path());
        let started = std::time::Instant::now();
        let owned = super::bounded_package_probe(
            command,
            std::time::Duration::from_millis(500),
        )
        .await;
        assert!(!owned);
        assert!(started.elapsed() < std::time::Duration::from_secs(2));
        assert!(directory.path().join("started").exists());
        assert_eq!(
            linux_update_method(
                Some(&BundleType::Rpm),
                false,
                host(false, owned, false, true)
            ),
            UpdateMethod::Manual
        );
        // The fixture writes after two seconds if it was left alive. Waiting
        // here proves timeout cleanup terminated the actual child, not just its waiter.
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
        assert!(!directory.path().join("completed").exists());
    }

    #[tokio::test]
    async fn staged_packages_are_private_unique_and_removed_after_consumption()
    {
        let first = with_staged_package("rpm", b"first".to_vec(), |path| {
            assert_eq!(std::fs::read(path)?, b"first");
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                assert_eq!(
                    path.metadata()?.permissions().mode() & 0o777,
                    0o600
                );
                assert_eq!(
                    path.parent().unwrap().metadata()?.permissions().mode()
                        & 0o777,
                    0o700
                );
            }
            Ok(path.to_path_buf())
        })
        .await
        .unwrap();
        assert!(!first.parent().unwrap().exists());
        let second = with_staged_package("rpm", b"second".to_vec(), |path| {
            assert_eq!(std::fs::read(path)?, b"second");
            Ok(path.to_path_buf())
        })
        .await
        .unwrap();
        assert_ne!(first, second);
        assert!(!second.parent().unwrap().exists());
    }

    #[tokio::test]
    async fn staged_packages_clean_up_after_consumer_failure() {
        let path = std::sync::Arc::new(std::sync::Mutex::new(None));
        let captured = path.clone();
        let failure = with_staged_package(
            "deb",
            vec![1],
            move |path| -> std::io::Result<()> {
                *captured.lock().unwrap() = Some(path.to_path_buf());
                std::process::Command::new(
                    "axolotl-missing-package-installer-66b39c7d",
                )
                .output()
                .map(|_| ())
            },
        )
        .await;
        assert!(failure.is_err());
        assert!(
            !path
                .lock()
                .unwrap()
                .as_ref()
                .unwrap()
                .parent()
                .unwrap()
                .exists()
        );
    }

    #[tokio::test]
    async fn a_child_process_consumes_the_staged_bytes_and_releases_the_directory()
     {
        let (path, output) =
            with_staged_package("rpm", b"verified package".to_vec(), |path| {
                #[cfg(windows)]
                let output = std::process::Command::new("cmd")
                    .args(["/D", "/C", "type"])
                    .arg(path)
                    .output()?;
                #[cfg(not(windows))]
                let output =
                    std::process::Command::new("cat").arg(path).output()?;
                Ok((path.to_path_buf(), output))
            })
            .await
            .unwrap();
        assert!(output.status.success());
        assert_eq!(output.stdout, b"verified package");
        assert!(!path.parent().unwrap().exists());
    }

    #[tokio::test]
    async fn a_nonzero_child_exit_still_removes_the_staged_package() {
        let (path, output) = with_staged_package("deb", vec![1], |path| {
            #[cfg(windows)]
            let output = std::process::Command::new("cmd")
                .args(["/D", "/C", "exit", "7"])
                .output()?;
            #[cfg(not(windows))]
            let output = std::process::Command::new("sh")
                .args(["-c", "exit 7"])
                .output()?;
            Ok((path.to_path_buf(), output))
        })
        .await
        .unwrap();
        assert_eq!(output.status.code(), Some(7));
        assert!(!path.parent().unwrap().exists());
    }

    #[test]
    fn staged_package_refuses_existing_files_without_overwriting_them() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("update.rpm");
        std::fs::write(&path, b"unrelated").unwrap();
        assert_eq!(
            write_package_exclusively(&path, b"signed package")
                .unwrap_err()
                .kind(),
            std::io::ErrorKind::AlreadyExists
        );
        assert_eq!(std::fs::read(path).unwrap(), b"unrelated");
    }

    #[cfg(unix)]
    #[test]
    fn staged_package_refuses_symlinks_without_touching_the_target() {
        let directory = tempfile::tempdir().unwrap();
        let target = directory.path().join("unrelated");
        let path = directory.path().join("update.deb");
        std::fs::write(&target, b"unrelated").unwrap();
        std::os::unix::fs::symlink(&target, &path).unwrap();
        assert_eq!(
            write_package_exclusively(&path, b"signed package")
                .unwrap_err()
                .kind(),
            std::io::ErrorKind::AlreadyExists
        );
        assert_eq!(std::fs::read(target).unwrap(), b"unrelated");
    }

    #[tokio::test]
    async fn cancelling_the_wait_keeps_the_package_until_the_consumer_finishes()
    {
        let (started_tx, started_rx) = tokio::sync::oneshot::channel();
        let (release_tx, release_rx) = std::sync::mpsc::channel();
        let (finished_tx, finished_rx) = tokio::sync::oneshot::channel();
        let task = tokio::spawn(with_staged_package(
            "deb",
            b"verified".to_vec(),
            move |path| {
                started_tx.send(path.to_path_buf()).unwrap();
                release_rx.recv().unwrap();
                assert_eq!(std::fs::read(path)?, b"verified");
                finished_tx.send(()).unwrap();
                Ok(())
            },
        ));
        let path = started_rx.await.unwrap();
        task.abort();
        assert!(task.await.unwrap_err().is_cancelled());
        assert!(path.exists());
        release_tx.send(()).unwrap();
        finished_rx.await.unwrap();
        for _ in 0..100 {
            if !path.parent().unwrap().exists() {
                return;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        panic!("package directory remained after consumer completed");
    }

    /// A host whose package databases own the executable as given.
    fn host(
        dpkg_owns_exe: bool,
        rpm_owns_exe: bool,
        apt: bool,
        pkexec: bool,
    ) -> impl FnOnce() -> LinuxHost {
        move || LinuxHost {
            dpkg_owns_exe,
            rpm_owns_exe,
            apt,
            pkexec,
        }
    }

    #[test]
    fn only_a_dpkg_tracked_deb_updates_through_apt() {
        let deb = Some(&BundleType::Deb);
        assert_eq!(
            linux_update_method(deb, false, host(true, false, true, true)),
            UpdateMethod::Apt
        );
        // A .deb repackaged for another package manager (debtap, alien), or
        // a host without apt or pkexec, never runs apt.
        for probe in [
            host(false, true, true, true),
            host(true, false, false, true),
            host(true, false, true, false),
        ] {
            assert_eq!(
                linux_update_method(deb, false, probe),
                UpdateMethod::Manual
            );
        }
    }

    #[test]
    fn an_rpm_tracked_install_updates_through_rpm() {
        let rpm = Some(&BundleType::Rpm);
        assert_eq!(
            linux_update_method(rpm, false, host(false, true, false, true)),
            UpdateMethod::Rpm
        );
        for probe in [
            host(true, false, true, true),
            host(false, true, true, false),
        ] {
            assert_eq!(
                linux_update_method(rpm, false, probe),
                UpdateMethod::Manual
            );
        }
    }

    #[test]
    fn appimages_replace_themselves_on_any_distribution() {
        let method = linux_update_method(
            Some(&BundleType::AppImage),
            true,
            || -> LinuxHost { panic!("probed the host for an AppImage") },
        );
        assert_eq!(method, UpdateMethod::Updater);
        assert!(method.package_installer().is_none());
    }

    #[test]
    fn unknown_or_unpacked_installs_only_report_updates() {
        // An AppImage run from its extracted squashfs-root has no file to
        // replace; a binary without a bundle type was built from source or
        // repackaged (Flatpak, distribution packages).
        for (bundle, in_appimage) in [
            (Some(&BundleType::AppImage), false),
            (None, false),
            (None, true),
        ] {
            let method =
                linux_update_method(bundle, in_appimage, || -> LinuxHost {
                    panic!("probed the host for {bundle:?}")
                });
            assert_eq!(method, UpdateMethod::Manual);
            assert!(method.package_installer().is_none());
        }
    }

    #[test]
    fn install_methods_serialize_for_the_frontend() {
        assert_eq!(
            serde_json::to_value(UpdateMethod::Manual).unwrap(),
            serde_json::json!("manual")
        );
        assert_eq!(
            serde_json::to_value(UpdateMethod::Updater).unwrap(),
            serde_json::json!("updater")
        );
    }

    #[test]
    fn package_methods_install_their_own_package_format() {
        let apt = UpdateMethod::Apt.package_installer().unwrap();
        assert_eq!((apt.variant, apt.program), ("deb", "apt"));
        let rpm = UpdateMethod::Rpm.package_installer().unwrap();
        assert_eq!((rpm.variant, rpm.program), ("rpm", "rpm"));
    }

    #[test]
    fn package_install_failures_keep_authorization_status_and_available_output()
    {
        use super::package_install_failure;

        let dismissed = package_install_failure("apt", Some(126), b"", b"");
        assert!(dismissed.contains("exit code 126"));
        assert!(dismissed.contains("authorization request was dismissed"));
        assert!(dismissed.contains("No output was reported"));

        let denied =
            package_install_failure("apt", Some(127), b"\n", b"Denied\n");
        assert!(denied.contains("exit code 127"));
        assert!(denied.contains("authorization failed"));
        assert!(denied.ends_with("Denied"));

        let apt = package_install_failure(
            "apt",
            Some(100),
            b"APT error",
            b"Progress",
        );
        assert!(apt.contains("exit code 100"));
        assert!(apt.ends_with("APT error"));
        assert!(
            package_install_failure("rpm", None, b"", b"")
                .contains("terminated without an exit code")
        );
    }

    #[test]
    fn dpkg_ownership_needs_the_executable_in_the_file_list() {
        let list = "/.
/usr
/usr/bin
/usr/bin/Starlight Launcher
                    /usr/share/applications/Starlight Launcher.desktop
";
        assert!(dpkg_list_contains(
            list,
            std::path::Path::new("/usr/bin/Starlight Launcher")
        ));
        assert!(!dpkg_list_contains(
            list,
            std::path::Path::new("/home/me/Applications/Starlight Launcher")
        ));
        assert!(!dpkg_list_contains("", std::path::Path::new("/usr/bin/x")));
    }
}
