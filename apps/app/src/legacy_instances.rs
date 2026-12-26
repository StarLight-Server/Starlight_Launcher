// SPDX-FileCopyrightText: 2026 StarLight Team
// SPDX-License-Identifier: GPL-3.0-only

//! The user's preferences are still in the databases being compared.
//! Use the OS language and a native dialog before the main UI is available.

use futures::future::BoxFuture;
use tauri_plugin_dialog::{
    DialogExt, MessageDialogButtons, MessageDialogKind, MessageDialogResult,
};
use theseus::state::db::{LegacyInstanceChoice, LegacyInstanceConflict};

struct Prompt {
    title: &'static str,
    message: String,
    import: &'static str,
    skip: &'static str,
    cancel: &'static str,
}

impl Prompt {
    fn new(
        locale: &str,
        LegacyInstanceConflict {
            empty,
            alternative,
            instances,
        }: LegacyInstanceConflict,
    ) -> Self {
        if locale.starts_with("zh") {
            Self {
                title: "选择旧版实例数据",
                message: format!(
                    "{empty} 中没有实例，{alternative} 中有 {instances} 个实例。\n\n\
                     要从 {alternative} 导入实例及关联的账号和设置吗？原数据库和实例文件夹都会保留，更新通道不变。\n\n\
                     跳过所有来源将沿用空列表。取消后可在下次启动时重新选择。"
                ),
                import: "导入已有实例",
                skip: "跳过这份数据",
                cancel: "取消迁移",
            }
        } else {
            Self {
                title: "Choose your previous instances",
                message: format!(
                    "{empty} contains no instances. {alternative} contains {instances} instance(s).\n\n\
                     Import from {alternative}, including its accounts and settings? \
                     The original databases, instance folders and update channel will be preserved.\n\n\
                     Skipping every source keeps the empty library. Cancel to choose again on the next launch."
                ),
                import: "Import instances",
                skip: "Skip this source",
                cancel: "Cancel migration",
            }
        }
    }

    fn choice(&self, answer: MessageDialogResult) -> LegacyInstanceChoice {
        // Some native backends use standard Yes/No buttons even with
        // custom labels. A closed dialog is never an affirmative choice.
        match answer {
            MessageDialogResult::Yes => LegacyInstanceChoice::ImportAlternative,
            MessageDialogResult::No => LegacyInstanceChoice::SkipAlternative,
            MessageDialogResult::Custom(label) if label == self.import => {
                LegacyInstanceChoice::ImportAlternative
            }
            MessageDialogResult::Custom(label) if label == self.skip => {
                LegacyInstanceChoice::SkipAlternative
            }
            _ => LegacyInstanceChoice::Cancel,
        }
    }
}

pub(super) fn choose(
    app: &tauri::AppHandle,
    conflict: LegacyInstanceConflict,
) -> BoxFuture<'static, LegacyInstanceChoice> {
    let locale = tauri_plugin_os::locale().unwrap_or_default();
    let prompt = Prompt::new(&locale, conflict);
    let (sender, receiver) = tokio::sync::oneshot::channel();
    app.dialog()
        .message(&prompt.message)
        .title(prompt.title)
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::YesNoCancelCustom(
            prompt.import.into(),
            prompt.skip.into(),
            prompt.cancel.into(),
        ))
        .show_with_result(move |answer| {
            let _ = sender.send(prompt.choice(answer));
        });
    Box::pin(
        async move { receiver.await.unwrap_or(LegacyInstanceChoice::Cancel) },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_and_custom_answers_preserve_explicit_consent() {
        use LegacyInstanceChoice::*;
        use MessageDialogResult as Answer;

        for language in ["zh-CN", "en-US"] {
            let prompt = Prompt::new(
                language,
                LegacyInstanceConflict {
                    empty: "release/app.db",
                    alternative: "beta/app.db",
                    instances: 17,
                },
            );
            for detail in ["release/app.db", "beta/app.db", "17"] {
                assert!(prompt.message.contains(detail));
            }
            for (standard, label, choice) in [
                (Answer::Yes, prompt.import, ImportAlternative),
                (Answer::No, prompt.skip, SkipAlternative),
                (Answer::Cancel, prompt.cancel, Cancel),
            ] {
                assert_eq!(prompt.choice(standard), choice);
                assert_eq!(prompt.choice(Answer::Custom(label.into())), choice);
            }
            assert_eq!(prompt.choice(Answer::Custom("".into())), Cancel);
            assert_eq!(prompt.choice(Answer::Ok), Cancel);
        }
    }
}
