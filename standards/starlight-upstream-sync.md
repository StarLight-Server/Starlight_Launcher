# Starlight Launcher 上游同步

## 本次基线

| 用途       | 提交        | 说明                                                                                                                |
| ---------- | ----------- | ------------------------------------------------------------------------------------------------------------------- |
| 第一父提交 | `8ac04e9a6` | 星光主线，含 1.0.6 下载元数据与托管整合包修复                                                                       |
| 第二父提交 | `fe618c5da` | [Axolotl main](https://github.com/Axolotl-Launcher/Axolotl/commit/fe618c5da0f0dd1114adbe5ab8d7f4327fbe6093)，1.11.6 |
| 首次对照点 | `bb9385c0e` | Axolotl 1.9.6-beta.3，与星光初始快照 `6a295f9` 仅相差 17 个路径                                                     |

两个仓库此前没有共同祖先。首次同步用对照点识别双方各自修改过的文件，合并提交保留两边历史。后续同步可让 Git 直接计算共同祖先。在星光分支上检查下一批上游变化可运行以下命令。

```sh
git fetch --no-tags https://github.com/Axolotl-Launcher/Axolotl.git main
git merge-base HEAD FETCH_HEAD
git diff --stat HEAD...FETCH_HEAD
```

## 合并时需要保护的行为

- **账号与启动**　首次设置和侧栏支持星光皮肤站与微软账号。同一角色 UUID 可以出现在不同登录来源中。启动沿用侧栏选中的游戏账号，刷新其他账号不能改变当前选择。
- **实例**　[托管整合包](../standards/hosted-modpacks.md)在启动前按服务端清单校验并同步，支持客户端拉取 Modrinth 文件。本地实例独立管理。切换关联整合包、降级和修改游戏环境须保留已有的确认或限制。
- **皮肤站**　首页、角色与衣柜、皮肤编辑器、Wiki、管理和公告走星光接口。首页可以切回通用实例视图。新增命令需同步核对 Tauri 注册、权限和前端调用。
- **发布**　保留 `cool.starlight.launcher`、`starlight://`、已有安装位置和便携目录、星光更新源和签名公钥。检查正式版和测试版切换、服务端回退、退出安装及失败恢复。上游主题引擎版本与星光发行版本独立。
- **仓库边界**　沿用星光官网、发布工作流和历史公告。保留上游编译所需的原生工具和子模块。未接入上游遥测服务、发布目标或本地工作树环境复制钩子。

## 旧数据升级

星光 1.0.6 的 116 个应用迁移和 6 个备份迁移按原路径和内容保留。对已经覆盖的上游迁移去重，把早于星光历史末尾的 12 个新迁移顺延到 `20261007010000` 至 `20261007120000`。缺失的设置列由 [兼容迁移](../packages/app-lib/migrations/20261226000000_starlight-legacy-import.sql) 补齐。今后新增迁移应基于合并后的顺序向前追加。

首次运行从旧版数据库的独立快照导入。1.0.x 的 Beta 和 Release 可以指向同一份 `profiles`，却分别从 `beta/app.db` 和 `release/app.db` 读取实例。未固定通道时，旧版会随版本号改变默认库。只保存更新偏好产生的 `active_channel: null` 还会使旧版 Beta 的数据库选择回落到 Release。

**从旧版分发更新时也要保护目标库。** 本地标签中，`v1.0.2-beta6` 无通道设置时读取 Release，`v1.0.2-beta7` 开始根据构建版本选择。从 `v1.0.2-beta17` 可见 Beta 升正式版的跨库复制逻辑。1.0.5-beta7 的 `App.vue::installUpdate` 先复制、切换，再生成更新备份。用旧版的真实数据库函数复测时，空 Beta 库覆盖了有 1 个实例的 Release 库，随后生成的更新备份也为 0。原实例文件仍在。旧版 `graduate_beta_to_release_on_final_update` 在有待安装正式版且已明确选择 Beta 时，也可能于退出时执行复制。复制失败时两条路径仍可能切换到另一份库。

安装新版本之前运行的是旧更新器。向这些用户发版前，先提供备份指引并使用隔离副本核对通道与存档。新程序首次启动时只能识别仍然存在的记录。若两份通道库都已被清空，应比较更早的备份或从保留下来的实例目录导入。后续同步不要恢复切换更新通道时覆盖数据库的行为。

首次导入时优先沿用已选通道。若该库没有实例，其他通道或更早的根目录 `app.db` 有实例，则显示两个库的相对路径和实例数，让用户选择整份导入、跳过或取消。不按文件大小判断，不合并账号，不改更新通道。取消不会写入导入完成记录。已有重试快照或完成记录时优先遵守原迁移流程，避免恢复主动删除的实例。完成后各通道共用新存储。旧版程序无法看到后续变更，回退前应备份整个数据目录。

回归测试 `starlight_106_` 使用旧版 116 个迁移生成临时库，验证双库选择、取消重试、明确保留空列表、再次打开和原文件保护。发布前还应使用隔离数据目录核对真实账号登录、托管实例进服、独立安装包更新及各平台签名。遇到用户反馈时可参考[实例列表恢复说明](starlight-instance-recovery.md)。运行 `cargo build --locked --release -p theseus --bin starlight-instance-check` 可构建离线检查工具。

## 本地验证入口

使用仓库指定的 Node、pnpm 和 Rust 版本，初始化两个子模块。组件测试需要 Playwright Chromium，Rust 测试使用 cargo-nextest 隔离进程级状态。桌面端编译时会嵌入前端资源，应先完成前端构建，避免并发刷新 `dist`。

```sh
git submodule update --init --recursive
pnpm install --frozen-lockfile
node scripts/axolotl/brand-guard.mjs
node scripts/axolotl/i18n-check.mjs
node scripts/axolotl/check-css-vars.mjs
node --test "scripts/axolotl/*.test.mjs"
pnpm --filter @modrinth/app-frontend test
pnpm --filter @modrinth/app-frontend build
pnpm --filter @axolotl/website build
cargo fmt --all --check
cargo nextest run --locked -p theseus
cargo nextest run --locked -p theseus_gui --features updater
cargo nextest run --locked -p axolotl-installer-ui
```

Windows 上构建安装器辅助程序并准备好 Tauri NSIS 后，可用临时目录验证含中文、空格的安装路径和便携更新。下列测试使用模拟程序，包含启动器更名、保留本地数据、替换失败回退和退出后重启的场景。

```sh
node --test apps/installer-ui/tests/executable-install.test.cjs apps/installer-ui/tests/portable-update.test.cjs apps/installer-ui/tests/installer-ui.test.cjs
```

保留完整的桌面端测试范围，确保同时检查 Tauri 命令注册、主窗口权限和调用参数的日志保护。执行 `node scripts/axolotl/check-migrations.mjs --base 8ac04e9a6 --current HEAD` 可核对本次同步前后的星光迁移记录。对发布历史的检查由 CI 单独执行。
