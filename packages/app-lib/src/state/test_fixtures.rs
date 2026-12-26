use super::*;
use std::sync::OnceLock;

/// Keep the shared state available for the entire test process. A failed
/// initialization must fail the fixture instead of waiting in State::get.
pub(crate) async fn global_state() -> Arc<State> {
    static ROOT: OnceLock<tempfile::TempDir> = OnceLock::new();
    if let Some(state) = LAUNCHER_STATE.get() {
        return Arc::clone(state);
    }
    let root = ROOT.get_or_init(|| tempfile::tempdir().unwrap());
    State::init_for_test(root.path().to_string_lossy().into_owned())
        .await
        .expect("failed to initialize test launcher state")
}

/// Create and reload a real unmanaged instance without emitting desktop
/// events. The unit test process has no Tauri window or event loop.
pub(crate) async fn unmanaged_instance(
    state: &State,
    label: &str,
) -> InstanceMetadata {
    let instance = create_instance(
        CreateInstance {
            name: format!("{label} {}", Uuid::new_v4()),
            path: None,
            game_version: "1.20.1".to_string(),
            loader: ModLoader::Vanilla,
            loader_version: None,
            icon_path: None,
            link: InstanceLink::Unmanaged,
            symlink_target: None,
            game_dir_override: None,
        },
        state,
    )
    .await
    .unwrap();
    get_instance(&instance.id, &state.pool)
        .await
        .unwrap()
        .expect("created test instance should be readable")
}
