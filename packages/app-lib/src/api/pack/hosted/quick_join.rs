use super::{BINDING, Binding, effective_mode, read_json};
use crate::State;
use crate::launcher::instance_runtime::InstanceRuntimeAdapter;
use crate::state::{
    DirectoryInfo, InstanceInstallStage, InstanceMetadata, InstanceMode,
};
use serde::Serialize;
use tokio::sync::Mutex;

pub(super) static CREATION: Mutex<()> = Mutex::const_new(());

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickJoinTarget {
    pub instance_id: String,
    pub created: bool,
}

pub async fn quick_join_instance() -> crate::Result<Option<String>> {
    let state = State::get().await?;
    let instances = crate::state::list_instances(&state.pool).await?;
    select_instance(&state.directories, &instances).await
}

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Installation {
    MissingDirectory,
    Unbound,
    Bound,
}

async fn installation(
    directories: &DirectoryInfo,
    metadata: &InstanceMetadata,
) -> crate::Result<Installation> {
    let dir =
        InstanceRuntimeAdapter::for_instance(&metadata.instance, directories)?
            .game_dir();
    match tokio::fs::metadata(&dir).await {
        Ok(meta) if meta.is_dir() => (),
        Ok(_) => return Ok(Installation::MissingDirectory),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Ok(Installation::MissingDirectory);
        }
        Err(e) => {
            return Err(crate::util::io::IOError::with_path(e, dir).into());
        }
    }
    Ok(if read_json::<Binding>(&dir, BINDING).await?.is_some() {
        Installation::Bound
    } else {
        Installation::Unbound
    })
}

async fn select_instance(
    directories: &DirectoryInfo,
    instances: &[InstanceMetadata],
) -> crate::Result<Option<String>> {
    let mut best = None;
    let mut failure = None;
    for metadata in instances {
        let mode = metadata.launch_overrides.instance_mode;
        if mode == Some(InstanceMode::Local) {
            continue;
        }
        let storage = match installation(directories, metadata).await {
            Ok(value) => value,
            Err(error) => {
                failure.get_or_insert(error);
                continue;
            }
        };
        if effective_mode(mode, storage == Installation::Bound)
            != InstanceMode::StarLight
        {
            continue;
        }
        let instance = &metadata.instance;
        let rank = (
            storage,
            instance.install_stage == InstanceInstallStage::Installed,
            instance.last_played,
            instance.created,
            &instance.id,
        );
        best = best.max(Some(rank));
    }

    // A broken legacy profile must neither hide a working instance nor
    // turn a failed lookup into permission to download a duplicate.
    match (best, failure) {
        (Some((.., id)), _) => Ok(Some(id.clone())),
        (None, Some(error)) => Err(error),
        (None, None) => Ok(None),
    }
}

/// Recheck under the same lock used by explicit hosted creation. Both
/// futures are lazy, so directory allocation only runs on a confirmed miss.
pub(super) async fn get_or_create(
    find: impl Future<Output = crate::Result<Option<String>>>,
    create: impl Future<Output = crate::Result<String>>,
) -> crate::Result<QuickJoinTarget> {
    let _guard = CREATION.lock().await;
    if let Some(instance_id) = find.await? {
        return Ok(QuickJoinTarget {
            instance_id,
            created: false,
        });
    }
    Ok(QuickJoinTarget {
        instance_id: create.await?,
        created: true,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pack::hosted::{
        create_from_publication, invalid, tests::test_publication,
    };
    use crate::state::test_fixtures::{global_state, unmanaged_instance};
    use std::path::Path;

    fn write_binding(root: &Path) {
        let data =
            serde_json::json!({"publication":test_publication(), "files":[]});
        std::fs::write(root.join(BINDING), data.to_string()).unwrap();
    }

    #[tokio::test]
    async fn prefers_a_working_recent_install_regardless_of_list_order() {
        let state = global_state().await;
        let dirs = &state.directories;
        let root = tempfile::tempdir().unwrap();
        write_binding(root.path());
        let mut ready = unmanaged_instance(&state, "Renamed").await;
        ready.instance.game_dir_override =
            Some(root.path().to_string_lossy().into_owned());
        ready.instance.install_stage = InstanceInstallStage::Installed;
        ready.instance.last_played = Some(chrono::Utc::now());
        ready.launch_overrides.instance_mode = Some(InstanceMode::StarLight);
        let mut older = ready.clone();
        older.instance.id = "older".into();
        older.instance.last_played = None;
        let mut missing = ready.clone();
        missing.instance.id = "stale".into();
        missing.instance.game_dir_override =
            Some(root.path().join("missing").to_string_lossy().into_owned());
        missing.instance.last_played =
            Some(chrono::Utc::now() + chrono::Duration::days(1));
        let mut partial = ready.clone();
        partial.instance.id = "partial".into();
        partial.instance.game_dir_override = None;
        partial.instance.install_stage = InstanceInstallStage::NotInstalled;
        let mut rows =
            vec![missing.clone(), older, partial.clone(), ready.clone()];
        for _ in 0..2 {
            assert_eq!(
                select_instance(dirs, &rows).await.unwrap().as_ref(),
                Some(&ready.instance.id)
            );
            rows.reverse();
        }
        assert_eq!(
            select_instance(dirs, &[missing.clone(), partial])
                .await
                .unwrap()
                .as_deref(),
            Some("partial")
        );
        assert_eq!(
            select_instance(dirs, &[missing]).await.unwrap().as_deref(),
            Some("stale")
        );
    }

    #[tokio::test]
    async fn legacy_binding_is_used_only_without_an_explicit_local_mode() {
        let state = global_state().await;
        let dirs = &state.directories;
        let mut row = unmanaged_instance(&state, "StarLight").await;
        let root = dirs.instance_game_dir(&row.instance);
        write_binding(&root);
        use std::slice::from_ref;
        assert!(
            select_instance(dirs, from_ref(&row))
                .await
                .unwrap()
                .is_none()
        );
        row.launch_overrides.instance_mode = None;
        assert_eq!(
            select_instance(dirs, from_ref(&row))
                .await
                .unwrap()
                .as_ref(),
            Some(&row.instance.id)
        );
        std::fs::write(root.join(BINDING), "{").unwrap();
        assert!(select_instance(dirs, from_ref(&row)).await.is_err());
        let mut other = unmanaged_instance(&state, "Working").await;
        other.launch_overrides.instance_mode = Some(InstanceMode::StarLight);
        let id = other.instance.id.clone();
        assert_eq!(
            select_instance(dirs, &[row, other]).await.unwrap(),
            Some(id)
        );
    }

    #[tokio::test]
    async fn simultaneous_confirmations_allocate_one_instance_and_one_directory()
     {
        let state = global_state().await;
        let root = tempfile::tempdir().unwrap();
        let pack = test_publication();
        let find = async || {
            let mut rows = crate::state::list_instances(&state.pool).await?;
            rows.retain(|row| row.instance.name == pack.manifest.name);
            select_instance(&state.directories, &rows).await
        };
        let confirm = || {
            get_or_create(
                find(),
                create_from_publication(
                    &state,
                    &pack,
                    Some(root.path().to_string_lossy().into_owned()),
                ),
            )
        };
        let (first, second) = tokio::join!(confirm(), confirm());
        let (first, second) = (first.unwrap(), second.unwrap());
        assert_ne!(first.created, second.created);
        assert_eq!(first.instance_id, second.instance_id);
        assert_eq!(root.path().read_dir().unwrap().count(), 1);
        assert_eq!(find().await.unwrap(), Some(first.instance_id));
    }

    #[tokio::test]
    async fn lookup_failure_never_starts_creation() {
        let result = get_or_create(
            async { Err(invalid("failed to list instances")) },
            async { panic!("unexpected installation") },
        )
        .await;
        assert!(result.is_err());
    }
}
