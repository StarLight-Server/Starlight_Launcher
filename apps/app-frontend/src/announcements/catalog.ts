export type AnnouncementLocale = 'en-US' | 'zh-CN'

export type AnnouncementChangeType =
	| 'added'
	| 'changed'
	| 'deprecated'
	| 'removed'
	| 'fixed'
	| 'security'

export type LocalizedAnnouncementText = Readonly<Record<AnnouncementLocale, string>>

export type AnnouncementChange = LocalizedAnnouncementText

export type LauncherAnnouncement = {
	readonly id: string
	readonly version: string
	readonly publishedAt: string
	readonly title: LocalizedAnnouncementText
	readonly changes: Readonly<Partial<Record<AnnouncementChangeType, readonly AnnouncementChange[]>>>
	readonly notes?: LocalizedAnnouncementText
	readonly externalUrl?: string
}

export const ANNOUNCEMENT_CHANGE_TYPES: readonly AnnouncementChangeType[] = [
	'added',
	'changed',
	'deprecated',
	'removed',
	'fixed',
	'security',
]

export const launcherAnnouncements: readonly LauncherAnnouncement[] = [
	{
		id: 'launcher-1.1.0-beta7',
		version: '1.1.0-beta7',
		publishedAt: '2027-01-01',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta7',
			'zh-CN': 'Starlight Launcher 1.1.0-beta7',
		},
		changes: {
			changed: [
				{
					'en-US':
						'Retrying a new modpack installation now reuses saved progress when available. You can retry missing files directly from the notification or the Downloads page.',
					'zh-CN':
						'新建整合包实例时，如果下载中断，重试会尽量复用已保存的进度。可直接从通知或下载页重试缺失文件。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed mod and modpack downloads getting stuck after repeated connection drops. The launcher now retries the unfinished part and keeps completed parts.',
					'zh-CN':
						'修复模组和整合包在多次断流后可能卡住的问题。启动器会保留已完成的分段，继续下载未完成的部分。',
				},
				{
					'en-US':
						'Failed downloads now bring the notification back with a Retry button, even if you closed it. Packs that need manual downloads show that they require action.',
					'zh-CN':
						'下载失败时会自动弹出通知并提供重试按钮，无需手动打开下载页。需要手动补齐文件的整合包也会给出提示。',
				},
				{
					'en-US':
						'Clicking Retry multiple times no longer starts duplicate tasks. Previous attempts stay in download history without covering the new task’s progress.',
					'zh-CN':
						'修复连续点击重试可能重复创建任务的问题。旧记录保留在下载历史中，不再遮挡新任务的进度。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta6',
		version: '1.1.0-beta6',
		publishedAt: '2026-12-30',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta6',
			'zh-CN': 'Starlight Launcher 1.1.0-beta6',
		},
		changes: {
			added: [
				{
					'en-US':
						'Press Enter in the username or password field to start signing in to StarLight. Confirming text with an input method will not submit the form.',
					'zh-CN':
						'登录 StarLight 时，在用户名或密码框按回车即可进入验证。使用输入法选词时，按回车不会提交登录。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed a Windows issue where opening the launcher several times in quick succession could put the game library into read-only recovery mode. The launcher now retries briefly if the library is still in use during a restart.',
					'zh-CN':
						'修复 Windows 上连续打开启动器可能导致游戏库误入只读恢复模式的问题。重启时如果游戏库仍被占用，启动器会短暂等待并重试。',
				},
				{
					'en-US':
						'Pressing Enter repeatedly opens just one captcha. If you cancel verification, delayed responses can no longer sign you in or replace a newer captcha.',
					'zh-CN':
						'连续按回车只会加载一次验证码。取消验证后，即使旧请求稍后返回，也不会继续登录或覆盖新的验证码。',
				},
				{
					'en-US':
						'Spaced out the buttons in confirmation dialogs for joining StarLight, switching versions and discarding image edits. Buttons now align to the right and wrap when space is limited.',
					'zh-CN':
						'修复一键加入服务器、切换版本和放弃图片修改等弹窗中按钮紧贴的问题。按钮统一右对齐，空间不足时自动换行。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta5',
		version: '1.1.0-beta5',
		publishedAt: '2026-12-30',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta5',
			'zh-CN': 'Starlight Launcher 1.1.0-beta5',
		},
		changes: {
			changed: [
				{
					'en-US':
						'When space is tight, Home moves the account sidebar into a drawer. Click the arrow to open it or press Esc to close it. Widening the window restores your sidebar preference.',
					'zh-CN':
						'首页空间不足时，账号侧栏会自动收起。点击右侧箭头可展开，按 Esc 可收起。窗口变宽后会恢复原来的侧栏设置。',
				},
				{
					'en-US': 'The player preview now shrinks on shorter screens so more of Home fits without scrolling.',
					'zh-CN': '窗口较矮时，角色预览会适当缩小，减少首页滚动。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed the Join StarLight button text overflowing at high zoom and the scroll-to-top button covering the Home layout switch.',
					'zh-CN':
						'修复高缩放下“一键加入 StarLight 服务器”文字越界，以及“回到顶部”按钮遮挡首页布局开关的问题。',
				},
				{
					'en-US':
						'Fixed overlapping date tooltips in the dashboard calendar when switching from the mouse to the arrow keys.',
					'zh-CN': '修复在自定义面板的日历上交替使用鼠标和方向键时，日期提示框重叠的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta4',
		version: '1.1.0-beta4',
		publishedAt: '2026-12-29',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta4',
			'zh-CN': 'Starlight Launcher 1.1.0-beta4',
		},
		changes: {
			added: [
				{
					'en-US':
						'Sign out of StarLight from the account card, including when your session has expired. Your saved Minecraft accounts and instances stay on this device.',
					'zh-CN':
						'可在账号卡片上退出 StarLight 登录，登录失效时也能操作。已保存的 Minecraft 账号和游戏实例会保留在本机。',
				},
			],
			changed: [
				{
					'en-US':
						'Home now fits the player preview, announcements, donations, join button and shortcuts into the available height. It scrolls when space runs out.',
					'zh-CN':
						'首页根据可用高度排列角色预览、公告、捐赠、加入服务器按钮和快捷入口，空间不足时才滚动。',
				},
				{
					'en-US':
						'Home loads secondary pages on demand. Skin previews pause when hidden and use fewer frames while idle.',
					'zh-CN': '首页子页面按需加载。皮肤预览在不可见时暂停绘制，待机时降低帧率。',
				},
				{
					'en-US':
						'Repeated log lines share memory, and idle database connections are released after bursts of activity. Exported error reports now include the launcher version.',
					'zh-CN':
						'重复日志共享内存，集中读写后会回收闲置数据库连接。导出的错误报告也会注明启动器版本。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed a memory leak when switching between Home and the dashboard. Skin and armor texture caches now have limits.',
					'zh-CN': '修复首页与自定义面板反复切换时的内存泄漏，并限制皮肤和盔甲贴图的缓存大小。',
				},
				{
					'en-US':
						'The correct tab stays selected after reordering instance tabs. The console now accounts for wide characters and indentation when wrapping long lines.',
					'zh-CN':
						'调整实例标签页顺序后，能正确选中当前页面。控制台折行时会计入中文字符和缩进占用的空间。',
				},
				{
					'en-US':
						'Hosted packs now put CurseForge resource packs in resourcepacks and shaders in shaderpacks. The next sync corrects files previously installed in mods.',
					'zh-CN':
						'托管整合包会将 CurseForge 资源包安装到 resourcepacks，光影包安装到 shaderpacks。下次同步时会纠正此前误装到 mods 的文件。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta3',
		version: '1.1.0-beta3',
		publishedAt: '2026-12-29',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta3',
			'zh-CN': 'Starlight Launcher 1.1.0-beta3',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Home toolbar and skin preview buttons now keep their labels on one line and move to the next row when space is limited.',
					'zh-CN': '修复首页工具栏和皮肤预览区按钮文字挤成多行的问题。空间不足时，整个按钮会移到下一行。',
				},
				{
					'en-US':
						'When moving the game library, the launcher now skips the old cache folder if access is denied and tells you which folders were left behind.',
					'zh-CN': '迁移游戏库时，若无权访问旧缓存目录，启动器会跳过该目录，并提示哪些目录未迁移。',
				},
				{
					'en-US': 'Fixed a crash that could occur on the first skin site login after startup.',
					'zh-CN': '修复启动后首次登录皮肤站时可能崩溃的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta2',
		version: '1.1.0-beta2',
		publishedAt: '2026-12-28',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta2',
			'zh-CN': 'Starlight Launcher 1.1.0-beta2',
		},
		changes: {
			added: [
				{
					'en-US':
						'Paint StarLight skins with a brush, eraser and color picker. Undo or redo edits, save a PNG or apply the skin to your character.',
					'zh-CN': '星光皮肤页新增画笔、橡皮擦和取色器。编辑时可撤销或重做，完成后可导出 PNG 或直接应用到角色。',
				},
				{
					'en-US': 'Administrators can toggle mandatory updates for individual launcher releases.',
					'zh-CN': '管理员可为单个启动器版本开启或关闭强制更新。',
				},
			],
			changed: [
				{
					'en-US': 'Launcher logs now group consecutive identical single-line info messages.',
					'zh-CN': '启动器日志会合并连续重复的单行普通信息，方便查找其他记录。',
				},
			],
			removed: [
				{
					'en-US': 'Removed Discord Rich Presence and its startup prompt.',
					'zh-CN': '移除 Discord 活动状态同步及启动时的隐私设置弹窗。',
				},
				{
					'en-US': 'Removed the built-in multiplayer rooms and local server management tools.',
					'zh-CN': '移除启动器内置的联机房间和本地服务器管理工具。',
				},
			],
		},
	},
	{
		id: 'launcher-1.1.0-beta1',
		version: '1.1.0-beta1',
		publishedAt: '2026-12-27',
		title: {
			'en-US': 'Starlight Launcher 1.1.0-beta1',
			'zh-CN': 'Starlight Launcher 1.1.0-beta1',
		},
		changes: {
			added: [
				{
					'en-US':
						'Design banners, generate commands and locate strongholds with the new Lab tools.',
					'zh-CN': '实验室新增旗帜设计师、命令生成器和要塞定位器。',
				},
			],
			changed: [
				{
					'en-US':
						'This beta brings in Axolotl Launcher 1.11.6 improvements to the seed map and download manager while keeping StarLight sign-in, skins and hosted modpack updates.',
					'zh-CN':
						'同步美西螈启动器 1.11.6 对种子地图和下载管理的改进，保留星光账号登录、皮肤站和托管整合包更新。',
				},
				{
					'en-US':
						'After migration, Beta and Release share one instance library. Switching update channels no longer copies one database over the other.',
					'zh-CN': '迁移完成后，测试版和正式版共用实例库。切换更新通道时不再复制或覆盖另一份数据库。',
				},
			],
			fixed: [
				{
					'en-US':
						'If the selected library is empty during the first import, the launcher shows the instance count in any other populated library. You can import its instances, accounts and settings, skip it or cancel and choose later.',
					'zh-CN':
						'修复更新后误选空库导致实例列表变空的问题。首次导入遇到空库时，会显示其他旧库的实例数量。可选择一并导入实例、账号和设置，也可跳过或取消后再选。',
				},
				{
					'en-US':
						'You can retry a failed library query. Reinstalling on Windows also detects existing Beta and Release data.',
					'zh-CN': '实例列表读取失败时可直接重试。Windows 重装时也能识别已有的测试版和正式版数据。',
				},
			],
		},
		notes: {
			'en-US':
				'Back up your launcher data and any custom game folders before upgrading or rolling back. If an older Beta has a pending update, save a copy before exiting. If instances are already missing, check earlier backups before copying or replacing any database.',
			'zh-CN':
				'升级或回退前，请备份启动器数据和自定义游戏目录。旧版 Beta 若有待安装的更新，退出前先另存一份。若实例已丢失，请先检查更早的备份，切勿用空库覆盖旧库。',
		},
	},
	{
		id: 'launcher-1.0.9',
		version: '1.0.9',
		publishedAt: '2026-12-29',
		title: {
			'en-US': 'Starlight Launcher 1.0.9',
			'zh-CN': 'Starlight Launcher 1.0.9',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Hosted packs now install CurseForge resource packs in resourcepacks and shaders in shaderpacks. The next sync corrects files previously installed in mods.',
					'zh-CN':
						'托管整合包现在将 CurseForge 资源包安装到 resourcepacks，将光影安装到 shaderpacks。下次同步时会纠正此前误装到 mods 的文件。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.8',
		version: '1.0.8',
		publishedAt: '2026-12-28',
		title: {
			'en-US': 'Starlight Launcher 1.0.8',
			'zh-CN': 'Starlight Launcher 1.0.8',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'When moving launcher data, the launcher now leaves an inaccessible old cache folder in place and skips missing source folders. This fixes a startup failure on Windows.',
					'zh-CN':
						'修复了迁移数据时可能因 Windows 拒绝访问旧缓存目录而无法启动的问题。启动器会保留无法访问的旧缓存，并跳过不存在的旧目录。',
				},
			],
			changed: [
				{
					'en-US': 'Exported error reports now include the launcher version.',
					'zh-CN': '导出的错误报告现在包含启动器版本号。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.7',
		version: '1.0.7',
		publishedAt: '2026-12-27',
		title: {
			'en-US': 'Starlight Launcher 1.0.7',
			'zh-CN': 'Starlight Launcher 1.0.7',
		},
		changes: {
			added: [
				{
					'en-US':
						'You can now sign out of your StarLight account from the sidebar. Your saved Minecraft accounts, instances and worlds stay on this device.',
					'zh-CN':
						'在侧栏「用户信息」中点击「退出登录」即可退出 StarLight 账号。已保存的 Minecraft 账号、实例和存档都会保留。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.6',
		version: '1.0.6',
		publishedAt: '2026-12-26',
		title: {
			'en-US': 'Starlight Launcher 1.0.6',
			'zh-CN': 'Starlight Launcher 1.0.6',
		},
		changes: {
			added: [
				{
					'en-US':
						'Hosted modpacks now support version 2 manifests. The launcher downloads Modrinth files directly and gets bundled overrides from StarLight. Existing hosted packs remain compatible.',
					'zh-CN':
						'支持第 2 版托管整合包清单。启动器直接下载 Modrinth 外链文件，包内覆盖文件仍从 StarLight 下载，原有托管包可继续使用。',
				},
			],
			changed: [
				{
					'en-US':
						'The launcher checks file size, SHA-1 and SHA-512, reuses verified local files and tries alternative download links when available.',
					'zh-CN':
						'安装时校验文件大小、SHA-1 和 SHA-512，优先复用已校验的本地文件。主链接失效时会尝试清单提供的备用地址。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5',
		version: '1.0.5',
		publishedAt: '2026-12-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.5',
			'zh-CN': 'Starlight Launcher 1.0.5',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed an issue where joining the StarLight server from the home page could download a second copy of the modpack. The launcher now checks for an existing instance again before downloading, even after repeated clicks.',
					'zh-CN':
						'修复点击「一键加入 StarLight 服务器」时偶尔重复下载整合包的问题。下载前会再次检查已有实例，连续点击也不会重复创建。',
				},
				{
					'en-US':
						'When several StarLight instances exist, quick join now prefers a working installation you played recently and skips missing folders when another copy is available.',
					'zh-CN':
						'有多个 StarLight 实例时，一键加入会优先打开最近玩过且安装完整的实例，避免误选游戏目录已失效的记录。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta7',
		version: '1.0.5-beta7',
		publishedAt: '2026-12-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta7',
			'zh-CN': 'Starlight Launcher 1.0.5-beta7',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed an issue where joining the StarLight server from the home page could download a second copy of the modpack. The launcher now checks for an existing instance again before downloading, even after repeated clicks.',
					'zh-CN':
						'修复点击「一键加入 StarLight 服务器」时偶尔重复下载整合包的问题。下载前会再次检查已有实例，连续点击也不会重复创建。',
				},
				{
					'en-US':
						'When several StarLight instances exist, quick join now prefers a working installation you played recently and skips missing folders when another copy is available.',
					'zh-CN':
						'有多个 StarLight 实例时，一键加入会优先打开最近玩过且安装完整的实例，避免误选游戏目录已失效的记录。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta6',
		version: '1.0.5-beta6',
		publishedAt: '2026-12-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta6',
			'zh-CN': 'Starlight Launcher 1.0.5-beta6',
		},
		changes: {
			changed: [
				{
					'en-US':
						'The launcher now loads additional languages on demand, reducing the amount of code it reads at startup.',
					'zh-CN': '按需加载其他语言包，减少启动时需要读取的脚本。',
				},
				{
					'en-US':
						'Improved processing times for large dependency graphs, bursts of console output, log redaction, modpack download progress and restore plans with many changes.',
					'zh-CN':
						'加快大型依赖图布局、批量日志显示和脱敏、整合包下载进度统计，以及大量文件变更时的恢复计划计算。',
				},
			],
			fixed: [
				{
					'en-US':
						'Restoring a backup now preserves excluded files and shared game folders, even after a change in filename capitalization on Windows. Interrupted restores also protect new local files when retried.',
					'zh-CN':
						'修复恢复备份时可能误删排除文件或覆盖共享游戏目录的问题，包括 Windows 下只改动文件名大小写的情况。恢复中断后重试也会保护新建的本地文件。',
				},
				{
					'en-US':
						'Fixed stale backup confirmations after switching instances and incorrect success messages after cancelling a backup or restore.',
					'zh-CN': '修复切换实例后仍可确认旧备份操作，以及取消备份或恢复后仍提示成功的问题。',
				},
				{
					'en-US':
						'Fixed downloads that could get stuck, modpack imports that could fail and CurseForge updates that could select the wrong loader version. Recovery now preserves local edits.',
					'zh-CN':
						'修复下载卡住、部分整合包导入失败和 CurseForge 更新后加载器版本不符的问题。中断恢复时会保留本地修改。',
				},
				{
					'en-US':
						'Fixed missing or out-of-order log lines, unrelated files being removed during log cleanup and crash reports from a previous game session appearing after a restart.',
					'zh-CN':
						'修复日志丢行、乱序、清理时误删无关文件，以及重启游戏后仍显示上次崩溃分析的问题。',
				},
				{
					'en-US':
						'Fixed repeated verification code submissions during registration and stale character or skin data after switching accounts.',
					'zh-CN': '修复皮肤站注册时重复提交验证码，以及切换账号后仍显示旧角色或皮肤的问题。',
				},
				{
					'en-US': 'Fixed missing circular dependencies in the dependency tree.',
					'zh-CN': '修复依赖树未显示循环依赖的问题。',
				},
				{
					'en-US':
						'Automatic update checks now recover from temporary errors and release unused resources.',
					'zh-CN': '自动更新检查遇到临时错误后会重试，并及时释放闲置资源。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta5',
		version: '1.0.5-beta5',
		publishedAt: '2026-12-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta5',
			'zh-CN': 'Starlight Launcher 1.0.5-beta5',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed an intermittent “Invalid token” error when launching Minecraft. If you are signed in to the StarLight account that owns the selected character, the launcher now renews the game token automatically.',
					'zh-CN':
						'修复已登录皮肤站但启动游戏时偶尔提示“Invalid token”的问题。只要当前登录的是所选角色所属的皮肤站账号，启动器就会自动更新游戏令牌，无需重新点击角色。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta4',
		version: '1.0.5-beta4',
		publishedAt: '2026-12-05',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta4',
			'zh-CN': 'Starlight Launcher 1.0.5-beta4',
		},
		changes: {
			fixed: [
				{
					'en-US': 'Fixed missing SHA-512 hashes for CurseForge files in exported modpacks.',
					'zh-CN': '修复导出整合包时 CurseForge 文件缺少 SHA-512 校验值的问题。',
				},
				{
					'en-US': 'Fixed hosted modpack synchronization errors not appearing in a dialog.',
					'zh-CN': '修复托管整合包同步失败时未显示错误弹窗的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta3',
		version: '1.0.5-beta3',
		publishedAt: '2026-11-27',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta3',
			'zh-CN': 'Starlight Launcher 1.0.5-beta3',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed an error when signing in again from Minecraft authentication error dialogs.',
					'zh-CN': '修复从 Minecraft 登录错误弹窗重新登录时出现的参数错误。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta2',
		version: '1.0.5-beta2',
		publishedAt: '2026-11-22',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta2',
			'zh-CN': 'Starlight Launcher 1.0.5-beta2',
		},
		changes: {
			added: [
				{
					'en-US':
						'StarLight download and installation failures now open a dialog with recovery advice, error details, copy, sign-in and retry actions, even after navigating to another page.',
					'zh-CN':
						'StarLight 下载或安装失败时显示错误弹窗，提供处理建议、错误详情、复制、登录及重试入口，切换页面后也能收到提醒。',
				},
			],
			changed: [
				{
					'en-US': 'Replaced the one-click StarLight server button icon with a four-point star.',
					'zh-CN': '将一键加入 StarLight 服务器按钮的图标改为四芒星。',
				},
				{
					'en-US':
						'Retrying from an error dialog opens Downloads and reuses the original instance or installation folder. Completing a retry does not automatically launch the game.',
					'zh-CN':
						'在错误弹窗中重试会打开下载页，并复用原实例或安装目录；重试完成后不会自动启动游戏。',
				},
			],
			fixed: [
				{
					'en-US':
						'Avoid duplicate dialogs for the same failure and suppress error dialogs for user cancellation and ongoing automatic retries.',
					'zh-CN': '避免同一次失败重复弹窗，主动取消和自动重试过程中不弹出错误窗口。',
				},
				{
					'en-US':
						'Distinguish expired sign-ins, access denial, storage failures and incomplete recovery, with retry support for failures before an instance has been created.',
					'zh-CN':
						'区分登录失效、访问被拒绝、文件存储错误及恢复未完成等原因，实例尚未创建时出错也可重试。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.5-beta1',
		version: '1.0.5-beta1',
		publishedAt: '2026-11-18',
		title: {
			'en-US': 'Starlight Launcher 1.0.5-beta1',
			'zh-CN': 'Starlight Launcher 1.0.5-beta1',
		},
		changes: {
			added: [
				{
					'en-US': 'Added a one-click option to install or launch the StarLight client from the home page.',
					'zh-CN': '在主页新增一键加入 StarLight 服务器，可下载安装或启动 StarLight 客户端。',
				},
			],
			changed: [
				{
					'en-US': 'Moved the home layout switch to the top bar.',
					'zh-CN': '将主页布局切换按钮移至顶部栏。',
				},
			],
			fixed: [
				{
					'en-US': 'Restored the circular captcha image and improved the rotation slider.',
					'zh-CN': '恢复验证码图片的圆形遮罩，并改进旋转滑块。',
				},
				{
					'en-US': 'Fixed NeoForge installation failing when older metadata references unavailable installer patches.',
					'zh-CN': '修复旧版元数据引用失效补丁时 NeoForge 安装失败的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.4',
		version: '1.0.4',
		publishedAt: '2026-11-16',
		title: {
			'en-US': 'Starlight Launcher 1.0.4',
			'zh-CN': 'Starlight Launcher 1.0.4',
		},
		changes: {
			added: [
				{
					'en-US': 'Added a "Restart to update" button in the update settings panel when a download is complete.',
					'zh-CN': '在更新设置面板新增“重启并更新”按钮，当下载完成后显示。',
				},
			],
			changed: [
				{
					'en-US': 'Instance launch now strictly follows the globally selected account from the sidebar, ignoring instance-specific player overrides.',
					'zh-CN': '实例启动现在严格遵循侧边栏全局选中的账号，不再读取实例绑定的特定玩家。',
				},
			],
			fixed: [
				{
					'en-US': 'Fixed instance launch failing when the global account does not match the instance-bound player.',
					'zh-CN': '修复全局账号与实例绑定玩家不匹配时导致的实例启动失败问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.4-beta2',
		version: '1.0.4-beta2',
		publishedAt: '2026-11-08',
		title: {
			'en-US': 'Starlight Launcher 1.0.4-beta2',
			'zh-CN': 'Starlight Launcher 1.0.4-beta2',
		},
		changes: {
			added: [
				{
					'en-US': 'Allow modpack installation.',
					'zh-CN': '允许安装模组包。',
				},
			],
			fixed: [
				{
					'en-US': 'Captcha slider thumb is now visible.',
					'zh-CN': '皮肤站验证码滑块中间圆点现可见。',
				},
				{
					'en-US': 'Captcha image is cropped properly instead of showing the full uncropped image.',
					'zh-CN': '皮肤站验证码图片使用裁剪显示，不再显示完整未裁剪图片。',
				},
				{
					'en-US': 'Instance launch no longer fails with "getInstancePlayer is not defined".',
					'zh-CN': '修复实例启动因缺少 getInstancePlayer 导入而失败的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.4-beta1',
		version: '1.0.4-beta1',
		publishedAt: '2026-11-02',
		title: {
			'en-US': 'Starlight Launcher 1.0.4-beta1',
			'zh-CN': 'Starlight Launcher 1.0.4-beta1',
		},
		changes: {
			added: [
				{
					'en-US': 'The update check panel adds a Restart and Update button.',
					'zh-CN': '检查更新面板增加重启并更新按钮。',
				},
			],
			fixed: [
				{
					'en-US':
						'Skip the source.jar when downloading mods to avoid downloading the source package.',
					'zh-CN': '下载 mod 时跳过 source.jar，避免下载源码包。',
				},
				{
					'en-US': 'Instance page tab order follows save order.',
					'zh-CN': '实例页标签顺序应用保存顺序。',
				},
				{
					'en-US': 'No more false crash reports after stopping the instance.',
					'zh-CN': '停止实例后不再误报游戏崩溃。',
				},
				{
					'en-US':
						'Skin Station (Yggdrasil) no longer forces traffic through the Fallen proxy when starting.',
					'zh-CN': '皮肤站(Yggdrasil)启动时不再强制走Fallen代理。',
				},
				{
					'en-US':
						'Improved hosted modpack network diagnostics with underlying error causes, request stages and timing, original and final addresses, connection details, and CDN request IDs. Credentials and signed URL parameters are redacted.',
					'zh-CN':
						'完善整合包网络错误日志，记录底层原因、失败阶段与耗时、原始及最终地址、连接信息和 CDN 请求编号，并隐藏登录凭据及链接中的敏感参数。',
				},
				{
					'en-US':
						'Restored the StarLight CDN download routing and AutoModSync compatibility fixes released in 1.0.2-beta17 but missing from subsequent releases. Verified local Mods are reused and externally managed files are preserved.',
					'zh-CN':
						'补回 1.0.2-beta17 已发布、但后续版本遗漏的 StarLight CDN 下载线路与 AutoModSync 兼容修复，复用已校验的本地 Mod，并保留外部管理的文件。',
				},
			],
		},
		notes: {
			'en-US': 'Beta release based on 1.0.3, retaining its fixes and the linked-instance loader improvements from 1.0.2-beta18.',
			'zh-CN': '本测试版基于 1.0.3，保留其修复以及 1.0.2-beta18 的关联实例加载器改进。',
		},
	},
	{
		id: 'launcher-1.0.3',
		version: '1.0.3',
		publishedAt: '2026-10-29',
		title: {
			'en-US': 'Starlight Launcher 1.0.3 — Emergency Bug Fix',
			'zh-CN': 'Starlight Launcher 1.0.3 — 紧急 Bug 修复',
		},
		changes: {
			added: [
				{
					'en-US':
						'Linked instances from launchers such as PCL and HMCL can now change Mod Loader versions after confirming that the original launcher may no longer recognize or launch the instance correctly.',
					'zh-CN':
						'从 PCL、HMCL 等启动器关联的实例，现在可在确认原启动器可能无法正常识别或使用该实例后，修改 Mod Loader 版本。',
				},
				{
					'en-US':
						'Mod Loader downgrades are allowed after a separate warning about mod compatibility, startup failures, and possible world save damage. Both warnings support one-time approval or remembered permission for the same operation on this instance; saved permissions can be reset in instance settings.',
					'zh-CN':
						'Mod Loader 降级可在单独确认模组不兼容、启动失败或存档损坏风险后继续。两类警告均支持仅本次授权，或勾选“本实例相同操作后续均允许，不再提示”；已保存的授权可在实例设置中重置。',
				},
				{
					'en-US':
						'Instance navigation tabs can now be reordered directly from the instance page, with save, cancel, and restore-default actions. The saved order applies to all instances on this device.',
					'zh-CN':
						'实例页面可直接拖拽调整导航标签顺序，支持保存、取消与恢复默认；保存后的顺序适用于此设备上的所有实例。',
				},
			],
			changed: [
				{
					'en-US':
						'StarLight Mod downloads now use mod-download.starlight.cool. External CurseForge and Modrinth files, including redirected downloads, follow their respective download source settings; StarLight-hosted files continue using the original server.',
					'zh-CN':
						'StarLight Mod 下载切换至 mod-download.starlight.cool；CurseForge、Modrinth 外链及跳转下载遵循各自的下载源设置，StarLight 自托管文件继续使用原站。',
				},
			],
			fixed: [
				{
					'en-US':
						'Reuse Mods already synchronized by AutoModSync after verifying their contents, preserving existing filenames and avoiding repeated downloads when the launcher cache is missing.',
					'zh-CN':
						'校验并复用 AutoModSync 已同步的 Mod，保留现有文件名，避免因文件名不同或启动器缓存缺失而重复下载。',
				},
				{
					'en-US':
						'Fixed cleanup mistakenly deleting AutoModSync-managed files sharing the .starlight.jar suffix. Borrowed files retain their ownership, and conflicting versions are reported before modifying the instance.',
					'zh-CN':
						'修复清理时误删共用 .starlight.jar 后缀的 AutoModSync 文件；保留借用文件归属，并在修改实例前提示版本冲突。',
				},
				{
					'en-US':
						'Fixed missing loader versions on linked instances preventing manual Fabric selection, and restored older supported Fabric versions to the available choices.',
					'zh-CN':
						'修复关联实例未读取实际加载器版本，导致无法手动选择 Fabric 版本的问题，并恢复可用旧版 Fabric 的选择。',
				},
				{
					'en-US':
						'Linked-instance version changes now preserve the original launch configuration for recovery and use the selected runtime on subsequent launches.',
					'zh-CN':
						'关联实例修改版本时保留原启动配置以便失败恢复，并修复后续启动可能未使用所选运行组件的问题。',
				},
				{
					'en-US':
						'Fixed download status labels wrapping between characters when file paths are long. Status labels now stay on one line, and the provider and status move together to the next row when space is limited.',
					'zh-CN':
						'修复下载卡片在文件路径较长时，“进行中”等状态文字异常换行的问题。状态标签保持单行，空间不足时来源和状态区域整体换到下一行。',
				},
				{
					'en-US':
						'Improved hosted modpack network diagnostics with underlying error causes, request stages and timing, original and final addresses, connection details, and CDN request IDs. Credentials and signed URL parameters are redacted.',
					'zh-CN':
						'完善整合包网络错误日志，记录底层原因、失败阶段与耗时、原始及最终地址、连接信息和 CDN 请求编号，并隐藏登录凭据及链接中的敏感参数。',
				},
				{
					'en-US':
						'Fixed active-tab selection after reordering instance tabs. Nested pages now select their closest matching parent tab.',
					'zh-CN': '修复调整实例标签顺序后的选中状态，子页面正确选中最匹配的父级标签。',
				},
			],
		},
		notes: {
			'en-US':
				'This is an emergency bug-fix release combining all changes from 1.0.2-beta17, 1.0.2-beta18, and 1.0.3-beta1, plus the current instance navigation and network diagnostics improvements.',
			'zh-CN':
				'这是一次紧急 Bug 修复版本，完整整合 1.0.2-beta17、1.0.2-beta18 与 1.0.3-beta1 的更新，并纳入当前实例标签排序和网络诊断改进。',
		},
	},
	{
		id: 'launcher-1.0.3-beta1',
		version: '1.0.3-beta1',
		publishedAt: '2026-10-28',
		title: {
			'en-US': 'Starlight Launcher 1.0.3-beta1',
			'zh-CN': 'Starlight Launcher 1.0.3-beta1',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed download status labels wrapping between characters when file paths are long. Status labels now stay on one line, and the provider and status move together to the next row when space is limited.',
					'zh-CN':
						'修复下载卡片在文件路径较长时，“进行中”等状态文字异常换行的问题。状态标签保持单行，空间不足时来源和状态区域整体换到下一行。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta18',
		version: '1.0.2-beta18',
		publishedAt: '2026-10-28',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta18',
			'zh-CN': 'Starlight Launcher 1.0.2-beta18',
		},
		changes: {
			added: [
				{
					'en-US':
						'Linked instances from launchers such as PCL and HMCL can now change Mod Loader versions after confirming that the original launcher may no longer recognize or launch the instance correctly.',
					'zh-CN':
						'从 PCL、HMCL 等启动器关联的实例，现在可在确认原启动器可能无法正常识别或使用该实例后，修改 Mod Loader 版本。',
				},
				{
					'en-US':
						'Mod Loader downgrades are allowed after a separate warning about mod compatibility, startup failures, and possible world save damage. Both warnings support one-time approval or remembered permission for the same operation on this instance; saved permissions can be reset in instance settings.',
					'zh-CN':
						'Mod Loader 降级可在单独确认模组不兼容、启动失败或存档损坏风险后继续。两类警告均支持仅本次授权，或勾选“本实例相同操作后续均允许，不再提示”；已保存的授权可在实例设置中重置。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed missing loader versions on linked instances preventing manual Fabric selection, and restored older supported Fabric versions to the available choices.',
					'zh-CN':
						'修复关联实例未读取实际加载器版本，导致无法手动选择 Fabric 版本的问题，并恢复可用旧版 Fabric 的选择。',
				},
				{
					'en-US':
						'Linked-instance version changes now preserve the original launch configuration for recovery and use the selected runtime on subsequent launches.',
					'zh-CN':
						'关联实例修改版本时保留原启动配置以便失败恢复，并修复后续启动可能未使用所选运行组件的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta17',
		version: '1.0.2-beta17',
		publishedAt: '2026-10-28',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta17',
			'zh-CN': 'Starlight Launcher 1.0.2-beta17',
		},
		changes: {
			changed: [
				{
					'en-US':
						'StarLight Mod downloads now use mod-download.starlight.cool. External CurseForge and Modrinth files, including redirected downloads, follow their respective download source settings; StarLight-hosted files continue using the original server.',
					'zh-CN':
						'StarLight Mod 下载切换至 mod-download.starlight.cool；CurseForge、Modrinth 外链及跳转下载遵循各自的下载源设置，StarLight 自托管文件继续使用原站。',
				},
			],
			fixed: [
				{
					'en-US':
						'Reuse Mods already synchronized by AutoModSync after verifying their contents, preserving existing filenames and avoiding repeated downloads when the launcher cache is missing.',
					'zh-CN':
						'校验并复用 AutoModSync 已同步的 Mod，保留现有文件名，避免因文件名不同或启动器缓存缺失而重复下载。',
				},
				{
					'en-US':
						'Fixed cleanup mistakenly deleting AutoModSync-managed files sharing the .starlight.jar suffix. Borrowed files retain their ownership, and conflicting versions are reported before modifying the instance.',
					'zh-CN':
						'修复清理时误删共用 .starlight.jar 后缀的 AutoModSync 文件；保留借用文件归属，并在修改实例前提示版本冲突。',
				},
			],
		},
		notes: {
			'en-US':
				'Test release focused on StarLight downloads and AutoModSync compatibility. Files with different contents still require an update or conflict resolution. AutoModSync itself is unchanged.',
			'zh-CN':
				'本测试版重点验证 StarLight 下载和 AutoModSync 兼容性；内容确实不同时仍需更新或处理冲突，AutoModSync 本身未改动。',
		},
	},
	{
		id: 'launcher-1.0.2',
		version: '1.0.2',
		publishedAt: '2026-10-25',
		title: {
			'en-US': 'Starlight Launcher 1.0.2',
			'zh-CN': 'Starlight Launcher 1.0.2',
		},
		changes: {
			added: [
				{
					'en-US':
						'Native skin site: sign-in, registration, password reset, account settings, players, downloads, world map, wiki, bug tracker, player review, chat rooms, and announcements all run inside the launcher, with a full admin console for server operators.',
					'zh-CN':
						'皮肤站全面原生化：登录、注册、找回密码、账号设置、玩家管理、资源下载、世界地图、维基、问题追踪、玩家审核、聊天室与公告中心均在启动器内运行，并为服务器管理员提供完整管理台。',
				},
				{
					'en-US':
						'Cross-instance sync: share game options, resource packs, data packs, multiplayer servers, command history, and creative hotbars across instances, with per-option toggles and a fine-grained game-settings editor.',
					'zh-CN':
						'跨实例同步：在实例间共享游戏设置、资源包、数据包、多人游戏服务器、命令历史与创造模式物品栏，支持逐项开关与精细的游戏设置编辑器。',
				},
				{
					'en-US':
						'Crash analysis: JVM and launcher crash logs can be uploaded, shared, and explained by an AI assistant, with automatic mod-change snapshots for quick diagnosis.',
					'zh-CN':
						'崩溃分析：支持上传与分享 JVM 崩溃和启动器日志，AI 助手自动解释崩溃原因，并自动对比崩溃前的模组变更以便快速定位。',
				},
				{
					'en-US':
						'Keyboard shortcuts: navigate and scroll the launcher with rebindable shortcuts configured in Settings.',
					'zh-CN': '键盘快捷键：可在设置中自定义启用并重排导航与快速滚动快捷键。',
				},
				{
					'en-US':
						'Instance groups: drag instances into groups in the library, with the grouping saved and synced.',
					'zh-CN': '实例分组：在资源库中拖拽实例进行分组，分组结果保存并同步。',
				},
				{
					'en-US':
						'Customize the Minecraft window title, and reorder both the skin site navigation tabs and the instance page tabs in Settings.',
					'zh-CN':
						'支持自定义 Minecraft 窗口标题；皮肤站导航标签与实例页面标签顺序均可在设置中调整。',
				},
				{
					'en-US':
						'Announcement center: launcher release notes and community announcements are browsable in-app.',
					'zh-CN': '公告中心：可在启动器内浏览版本更新日志与社区公告。',
				},
				{
					'en-US': 'Anniversary easter egg on October 4th, with extra hidden triggers to discover.',
					'zh-CN': '每年 10 月 4 日的周年庆彩蛋，另藏有其他触发方式等你发现。',
				},
			],
			changed: [
				{
					'en-US':
						'The skin site no longer runs in an embedded web page; all views are native launcher interfaces.',
					'zh-CN': '皮肤站不再依赖内嵌网页，全部界面改为启动器原生实现。',
				},
				{
					'en-US': 'Modpack downloads are served from a dedicated download domain.',
					'zh-CN': '整合包下载改由独立下载域名提供。',
				},
				{
					'en-US': 'The launcher repository was renamed to Starlight_Launcher.',
					'zh-CN': '启动器仓库更名为 Starlight_Launcher。',
				},
			],
			fixed: [
				{
					'en-US':
						'Security fixes backported from upstream: modpack path traversal patches now protect installs from unsafe paths.',
					'zh-CN': '合入上游安全修复：整合包路径穿越补丁现已保护安装过程免受不安全路径影响。',
				},
				{
					'en-US':
						'Fixed live logs falling behind and crash-log uploads failing; LogShare collection was switched to a lightweight collector.',
					'zh-CN': '修复实时日志积压与崩溃日志上传失败；LogShare 采集改用轻量日志收集器。',
				},
				{
					'en-US':
						'Fixed the announcement center crashing, wiki and profile pages going blank, garbled skin previews after switching players, instance groups not refreshing, and the server map being blocked by the content security policy.',
					'zh-CN':
						'修复公告中心崩溃、维基与个人资料页面空白、切换玩家后皮肤预览错乱、实例分组不刷新，以及服务器地图被内容安全策略拦截的问题。',
				},
				{
					'en-US':
						'Fixed false "content updated" prompts after automatic sync, and cross-instance sync tables missing on upgrade.',
					'zh-CN': '修复自动同步后误报内容更新，以及升级后跨实例同步数据表缺失的问题。',
				},
				{
					'en-US':
						'Fixed online-player prompts not rendering MOTD colors, backups failing for instances with external game directories, and the captcha image being cropped.',
					'zh-CN':
						'修复在线玩家提示不渲染 MOTD 颜色、外部游戏目录实例备份失败，以及验证码图片被裁切的问题。',
				},
				{
					'en-US':
						'Fixed Linux installs defaulting the game directory incorrectly, onboarding steps not scrolling to the target, and the update channel defaulting incorrectly for fresh installs.',
					'zh-CN':
						'修复 Linux 安装时游戏目录默认值错误、引导步骤不自动滚动到目标，以及全新安装更新渠道默认值错误的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta16',
		version: '1.0.2-beta16',
		publishedAt: '2026-10-25',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta16',
			'zh-CN': 'Starlight Launcher 1.0.2-beta16',
		},
		changes: {
			added: [
				{
					'en-US':
						'The order of the skin site navigation tabs can now be customized in Settings, under Home & navigation.',
					'zh-CN': '新增皮肤站导航标签顺序自定义，可在设置的「主页与导航」中调整。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta15',
		version: '1.0.2-beta15',
		publishedAt: '2026-10-24',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta15',
			'zh-CN': 'Starlight Launcher 1.0.2-beta15',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the announcement center failing to open and blank pages in the wiki and profile views caused by it.',
					'zh-CN': '修复公告中心无法打开，以及由此导致的维基与个人资料页面空白。',
				},
				{
					'en-US':
						'Fixed the skin preview showing garbled textures after switching between players.',
					'zh-CN': '修复切换玩家后皮肤预览出现纹理错乱的问题。',
				},
				{
					'en-US': 'Fixed instance group changes only showing up after refreshing the page.',
					'zh-CN': '修复实例分组修改后需要刷新页面才能生效的问题。',
				},
				{
					'en-US':
						'Fixed server maps not loading because the map iframe was blocked by the content security policy.',
					'zh-CN': '修复服务器地图因 iframe 被内容安全策略拦截而无法显示的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta14',
		version: '1.0.2-beta14',
		publishedAt: '2026-10-23',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta14',
			'zh-CN': 'Starlight Launcher 1.0.2-beta14',
		},
		changes: {
			added: [
				{
					'en-US':
						'Skin-site players can now be created, renamed and deleted, and one can be marked as the default account.',
					'zh-CN': '皮肤站玩家支持新建、重命名与删除，并可设置默认角色。',
				},
				{
					'en-US':
						'The wiki gained search, recent changes and category browsing, plus page watching and title moves.',
					'zh-CN': '维基支持搜索、最近更新与分类浏览，页面可关注并修改标题。',
				},
				{
					'en-US':
						'Wiki pages now support reading revision history, diffing versions and reverting to an older revision.',
					'zh-CN': '维基页面支持查看历史修订、版本对比与撤销到指定版本。',
				},
				{
					'en-US': 'Announcements now display the images attached on the skin site.',
					'zh-CN': '公告中心可显示皮肤站公告附带的图片。',
				},
				{
					'en-US': 'Bug reports now render their attached screenshots instead of file hashes.',
					'zh-CN': '问题追踪的附件图片改为直接展示，不再显示文件哈希。',
				},
			],
			changed: [
				{
					'en-US': 'The downloads page shows a sign-in prompt instead of an error when signed out.',
					'zh-CN': '未登录时资源下载页改为提示登录，不再弹出错误。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed the downloads page reporting a sign-in error even when already signed in.',
					'zh-CN': '修复资源下载页在已登录状态下仍提示未登录的问题。',
				},
				{
					'en-US':
						'Fixed the admin panel missing user permission groups, showing UUIDs instead of names for announcement authors, and showing option IDs in review answers.',
					'zh-CN':
						'修复管理面板不显示用户权限组、公告发布人显示为 UUID、审核作答显示选项 ID 的问题。',
				},
				{
					'en-US':
						'Fixed the wiki opening a blank page and internal links not navigating correctly.',
					'zh-CN': '修复维基首次打开为空白、内部链接跳转异常的问题。',
				},
				{
					'en-US': 'Skin-site player login errors now surface the server-provided reason.',
					'zh-CN': '皮肤站玩家登录失败时改为显示服务端给出的具体原因。',
				},
				{
					'en-US': 'Fixed server maps being blocked by CSP and font commands missing permission.',
					'zh-CN': '修复服务器地图被 CSP 拦截、字体命令缺少权限的问题。',
				},
				{
					'en-US': 'Backups now support instances that use an external game directory.',
					'zh-CN': '备份支持使用外部游戏目录的实例。',
				},
				{
					'en-US': 'The online-player tooltip now renders MOTD colour codes.',
					'zh-CN': '在线玩家提示可渲染 MOTD 颜色代码。',
				},
				{
					'en-US': 'Fixed captcha images being cropped and missing the rotation hint.',
					'zh-CN': '修复验证码图片被裁切、缺少旋转提示的问题。',
				},
				{
					'en-US':
						'The skin-site player list now retries automatically and shows an error state after failures.',
					'zh-CN': '皮肤站玩家列表加载失败后自动重试，并显示错误状态。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta13',
		version: '1.0.2-beta13',
		publishedAt: '2026-10-21',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta13',
			'zh-CN': 'Starlight Launcher 1.0.2-beta13',
		},
		changes: {
			changed: [
				{
					'en-US':
						'The redesigned home page brings together the 3D skin preview, skin site and Microsoft player selection, announcements, donation acknowledgements and a compact navigation toolbar.',
					'zh-CN':
						'新版首页集中展示 3D 皮肤预览、皮肤站与微软玩家切换、公告、捐赠鸣谢及底部功能工具栏。',
				},
			],
			fixed: [
				{
					'en-US':
						'The home page keeps the current 3D skin preview stable when accounts or avatars refresh in the background, avoiding unnecessary texture reloads and model flicker.',
					'zh-CN':
						'后台刷新账号或头像时保持当前 3D 皮肤预览稳定，避免无关刷新导致纹理重新加载和模型闪烁。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta12',
		version: '1.0.2-beta12',
		publishedAt: '2026-10-21',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta12',
			'zh-CN': 'Starlight Launcher 1.0.2-beta12',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed automatic updates ignoring server rollbacks to an earlier launcher version.',
					'zh-CN': '修复启动器忽略服务端旧版本回滚的问题，回滚后可自动下载并在退出或重启时安装。',
				},
				{
					'en-US':
						'Fixed outdated update checks and downloads overriding a newly selected update version.',
					'zh-CN': '修复旧的更新检查或下载结果覆盖新目标版本的问题。',
				},
			],
		},
		notes: {
			'en-US':
				'Install this version once to enable automatic rollback support for subsequent updates.',
			'zh-CN': '需要先安装一次此版本，之后才能自动跟随服务端回滚。',
		},
	},
	{
		id: 'launcher-1.0.2-beta11',
		version: '1.0.2-beta11',
		publishedAt: '2026-10-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta11',
			'zh-CN': 'Starlight Launcher 1.0.2-beta11',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Filled missing Chinese translations across skin site sign-in, announcements, verification, registration, account settings, downloads and maps, and localized remaining user and Wiki labels.',
					'zh-CN':
						'补齐皮肤站登录、公告、验证、注册、账号设置、下载和地图等界面的中文翻译，并修复用户信息与维基权限选项中的英文标签。',
				},
				{
					'en-US':
						'Renew the saved skin site JWT on launcher startup before loading the user and announcements. Fixed overlapping refresh, sign-in and sign-out requests that could leave the account in an incorrect state.',
					'zh-CN':
						'启动启动器时先刷新已保存的皮肤站 JWT，再加载用户与公告；修复刷新、登录和退出请求交错时可能导致的账号状态异常。',
				},
				{
					'en-US':
						'Announcements now reload after sign-in, show a sign-in hint when signed out, and offer a retry action after a loading failure.',
					'zh-CN': '公告在登录后自动重新加载，未登录时显示登录提示，加载失败时可直接重试。',
				},
			],
			changed: [
				{
					'en-US':
						'Skin site release publishing now uses chunked uploads and reports synchronization failures explicitly. Localization checks also scan message IDs used in source to catch missing catalog entries.',
					'zh-CN':
						'皮肤站自动发布改用分片上传，同步失败会明确报错；国际化检查新增源码词条扫描，防止再次遗漏语言包内容。',
				},
			],
		},
		notes: {
			'en-US':
				'If the previously saved JWT has already expired, sign in again once to restore the session.',
			'zh-CN': '如果此前保存的 JWT 已经过期，需要重新登录一次以恢复会话。',
		},
	},
	{
		id: 'launcher-1.0.2-beta10',
		version: '1.0.2-beta10',
		publishedAt: '2026-10-20',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta10',
			'zh-CN': 'Starlight Launcher 1.0.2-beta10',
		},
		changes: {
			security: [
				{
					'en-US':
						'Backported the upstream Axolotl modpack path traversal fix to prevent malicious modpacks from writing files outside the intended installation directory.',
					'zh-CN':
						'合入上游 Axolotl 整合包路径穿越安全补丁，阻止恶意整合包向安装目录之外写入文件。',
				},
				{
					'en-US':
						'Strengthened path validation for Modrinth and CurseForge modpacks, server installations, cached files and modpack uninstall cleanup, including unsafe Windows path aliases.',
					'zh-CN':
						'加强 Modrinth 与 CurseForge 整合包、服务端安装、缓存文件及整合包卸载清理的路径校验，拦截不安全的 Windows 路径别名。',
				},
			],
		},
		notes: {
			'en-US':
				'Users of earlier versions should update promptly, especially before installing modpacks from untrusted sources.',
			'zh-CN': '建议旧版本用户尽快更新，尤其是在安装来源不明的整合包之前。',
		},
	},
	{
		id: 'launcher-1.0.2-beta9',
		version: '1.0.2-beta9',
		publishedAt: '2026-10-19',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta9',
			'zh-CN': 'Starlight Launcher 1.0.2-beta9',
		},
		changes: {
			added: [
				{
					'en-US':
						'Finished the skin site admin console: system overview, announcements, user and player management, review paper editor, mod upload with batch operations, chat room management with real-time voice, servers, audit log, resource downloads, donations and launcher releases.',
					'zh-CN':
						'补全皮肤站管理台：系统概览、公告、用户与玩家管理、审核试卷编辑器、Mod 上传与批量操作、聊天室房间管理与实时语音、服务器、审计日志、资源下载、捐赠与启动器版本管理。',
				},
				{
					'en-US':
						'Added Wiki management to the admin console, including a MediaWiki migration center that imports pages from an existing wiki and lets you review, publish or roll back the result.',
					'zh-CN':
						'管理台新增维基管理，包含 MediaWiki 迁移中心：可从现有 Wiki 导入页面，并对结果进行审核、发布或回滚。',
				},
				{
					'en-US':
						'Added a read-only Wiki reader in the launcher: render pages, follow links between entries, and keep a back stack while browsing.',
					'zh-CN': '启动器新增维基阅读页：渲染词条正文、跟随词条链接跳转，并在浏览时保留返回栈。',
				},
			],
			changed: [
				{
					'en-US':
						'Releases are now published to the skin site automatically when a tag is pushed, so the download page stays in sync without a manual upload.',
					'zh-CN': '推送 tag 发版时会自动把版本同步到皮肤站，下载页无需再手动上传即可保持同步。',
				},
				{
					'en-US': 'Server management pages are only shown to web administrators.',
					'zh-CN': '服务器管理页仅对网页管理员展示。',
				},
			],
			fixed: [
				{
					'en-US': 'Fixed the Chinese and English text on the skin site home navigation cards.',
					'zh-CN': '修复皮肤站主页导航卡片的中英文案。',
				},
				{
					'en-US': 'Renamed the public download and map endpoints to resolve a duplicate export.',
					'zh-CN': '重命名公开下载与地图接口，解决导出冲突。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta8',
		version: '1.0.2-beta8',
		publishedAt: '2026-10-18',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta8',
			'zh-CN': 'Starlight Launcher 1.0.2-beta8',
		},
		changes: {
			added: [
				{
					'en-US':
						'The skin site is now fully native inside the launcher: sign-in, registration, password reset, account settings, players, downloads, world map and player review all run through the launcher UI instead of an embedded web page.',
					'zh-CN':
						'皮肤站全面改为启动器原生界面：登录、注册、找回密码、账号设置、角色管理、资源下载、服务器地图与玩家审核均不再依赖内嵌网页。',
				},
				{
					'en-US':
						'Added a bug tracker: browse and filter issues, read details and comments, post replies, create new issues and follow notifications.',
					'zh-CN':
						'新增问题追踪：可浏览与筛选问题、查看详情与评论、发表回复、提交新问题并接收通知。',
				},
				{
					'en-US':
						'Added an admin console with a permission gate: system overview, announcements, users, players, player review and launcher releases.',
					'zh-CN':
						'新增管理控制台（带权限校验）：系统概览、公告管理、用户管理、玩家管理、玩家审核与启动器版本管理。',
				},
			],
			changed: [
				{
					'en-US':
						'Hosted modpack downloads now go through the dedicated download server, keeping large downloads off the main API host.',
					'zh-CN': '整合包下载改为走独立的下载服务器，避免大文件下载挤占主 API 服务。',
				},
			],
			fixed: [
				{
					'en-US':
						'LogShare now collects logs with a lightweight reader, fixing crash log uploads that previously failed.',
					'zh-CN': 'LogShare 改用轻量日志收集，修复崩溃日志上传失败的问题。',
				},
				{
					'en-US': 'The onboarding tour now scrolls each step into view when the step changes.',
					'zh-CN': '引导教程在切换步骤时自动滚动到目标元素。',
				},
				{
					'en-US': 'Fixed a type mismatch while collecting crash context credentials.',
					'zh-CN': '修复崩溃上下文凭据收集中的类型不匹配问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta7',
		version: '1.0.2-beta7',
		publishedAt: '2026-10-17',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta7',
			'zh-CN': 'Starlight Launcher 1.0.2-beta7',
		},
		changes: {
			fixed: [
				{
					'en-US': 'Fixed real-time log backlog that could stall the console under heavy output.',
					'zh-CN': '修复实时日志积压导致控制台卡顿的问题。',
				},
				{
					'en-US':
						'The update channel now defaults to the build type: installing a Beta build starts on the Beta channel instead of Release.',
					'zh-CN':
						'更新通道默认值改为跟随安装包版本：安装 Beta 版后默认使用 Beta 通道，不再回落为 Release。',
				},
				{
					'en-US':
						'On Linux, the default game directory for StarLight instances no longer points at the system install path (e.g. /usr/bin); it falls back to the home directory.',
					'zh-CN':
						'Linux 上 StarLight 实例的默认游戏目录不再指向系统安装路径（如 /usr/bin），改为回退到用户主目录。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta6',
		version: '1.0.2-beta6',
		publishedAt: '2026-10-11',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta6',
			'zh-CN': 'Starlight Launcher 1.0.2-beta6',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added keyboard shortcut settings: enable and rebind navigation and quick-scrolling shortcuts.',
					'zh-CN': '新增键盘快捷键设置：可启用并自定义导航与快速滚动快捷键。',
				},
				{
					'en-US':
						'Added crash log sharing and AI analysis: share crash diagnostics to LogShare for a structured summary and optional AI analysis, with a rebuilt crash window that browses log files and streams the analysis.',
					'zh-CN':
						'新增崩溃日志分享与 AI 分析：可将崩溃诊断分享到 LogShare 获取结构化摘要与 AI 分析；崩溃窗口重做为双栏布局，可浏览日志文件并流式查看分析结果。',
				},
				{
					'en-US':
						'Crash logs now also collect JVM crash reports (hs_err_pid*.log) and launcher logs.',
					'zh-CN': '崩溃日志现在也会收集 JVM 崩溃报告（hs_err_pid*.log）与启动器日志。',
				},
				{
					'en-US': 'Added a launcher log export entry.',
					'zh-CN': '新增启动器日志导出入口。',
				},
				{
					'en-US': 'Instance groups can now be reordered by dragging.',
					'zh-CN': '实例分组支持拖拽重排。',
				},
			],
			changed: [
				{
					'en-US': 'Synced the latest supported AI chat model list from LobeHub.',
					'zh-CN': '同步 LobeHub 最新的 AI 聊天模型列表。',
				},
			],
			fixed: [
				{
					'en-US': 'Fixed remote announcements not refreshing.',
					'zh-CN': '修复远端公告不刷新的问题。',
				},
				{
					'en-US': 'Completed the Chinese translations for the armor preview feature.',
					'zh-CN': '补齐盔甲预览功能的中文翻译。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta5',
		version: '1.0.2-beta5',
		publishedAt: '2026-10-11',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta5',
			'zh-CN': 'Starlight Launcher 1.0.2-beta5',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added a remote announcements center: a bell in the top bar opens a panel listing launcher announcements fetched from the Starlight skin site.',
					'zh-CN':
						'新增远程公告中心：顶栏的铃铛可打开公告面板，展示从 Starlight 皮肤站拉取的启动器公告。',
				},
				{
					'en-US':
						'Added a custom Minecraft window title option: set a global toggle and default title, and let each instance override it. The game window is renamed on Windows.',
					'zh-CN':
						'新增自定义 Minecraft 窗口标题：可设置全局开关与默认标题，并允许各实例单独覆盖；Windows 下会重命名游戏窗口。',
				},
			],
			fixed: [
				{
					'en-US': 'Completed the Chinese translations for the armor preview feature.',
					'zh-CN': '补齐盔甲预览功能的中文翻译。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta4',
		version: '1.0.2-beta4',
		publishedAt: '2026-10-08',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta4',
			'zh-CN': 'Starlight Launcher 1.0.2-beta4',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added armor and armor-trim rendering to the skin preview, letting you try on armor pieces and trim patterns directly in the skin editor.',
					'zh-CN':
						'皮肤预览新增盔甲与盔甲纹饰渲染，可在皮肤编辑器内直接试穿各部位盔甲并调整纹饰图案。',
				},
				{
					'en-US':
						'Armor preview selections in the skin editor are now saved locally, so they persist across sessions.',
					'zh-CN': '皮肤编辑器中的盔甲预览选择现在会保存在本地，跨会话保留。',
				},
			],
			changed: [
				{
					'en-US':
						'Improved download scheduling to reduce concurrency automatically when tasks are waiting for capacity, making large Minecraft installations more reliable on constrained connections.',
					'zh-CN':
						'优化下载任务调度：任务因容量不足排队时会自动降低并发，提升大型 Minecraft 版本在受限网络环境下的安装稳定性。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed downloads timing out while waiting for internal connection capacity, which could cause Minecraft installations to fail even when the network was available.',
					'zh-CN':
						'修复下载任务等待内部连接容量时过早超时，导致网络正常的情况下 Minecraft 安装仍可能失败的问题。',
				},
				{
					'en-US': 'Fixed instance group changes not saving for some instances.',
					'zh-CN': '修复部分实例的分组修改无法保存的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta3',
		version: '1.0.2-beta3',
		publishedAt: '2026-10-04',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta3',
			'zh-CN': 'Starlight Launcher 1.0.2-beta3',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the anniversary celebration banner not showing above the window title bar, and made the banner background semi-transparent so the content behind it stays visible.',
					'zh-CN':
						'修复周年庆庆祝横幅被窗口标题栏遮挡、无法显示的问题，并将横幅背景改为半透明，避免遮住下方内容。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta2',
		version: '1.0.2-beta2',
		publishedAt: '2026-10-04',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta2',
			'zh-CN': 'Starlight Launcher 1.0.2-beta2',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the launcher failing to start with "no such table: synced_pack_catalog": the cross-instance sync migration was missing the synced_pack_catalog and synced_pack_instances tables.',
					'zh-CN':
						'修复启动器因 "no such table: synced_pack_catalog" 无法启动的问题：跨实例同步迁移遗漏了 synced_pack_catalog 与 synced_pack_instances 两张表。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.2-beta1',
		version: '1.0.2-beta1',
		publishedAt: '2026-10-04',
		title: {
			'en-US': 'Starlight Launcher 1.0.2-beta1',
			'zh-CN': 'Starlight Launcher 1.0.2-beta1',
		},
		changes: {
			added: [
				{
					'en-US':
						'Cross-instance sync: share game options, resource packs, data packs, multiplayer servers, command history, and creative hotbars across instances, with per-option toggles and a fine-grained game-settings editor.',
					'zh-CN':
						'跨实例同步：可跨实例共享游戏选项、资源包、数据包、多人服务器、命令历史与创造模式快捷栏，支持逐项开关与精细的游戏设置编辑器。',
				},
				{
					'en-US':
						'Starlight turns 12! On October 4th every year the launcher now shows a celebration banner and falling confetti. The anniversary number is computed from 2014.',
					'zh-CN':
						'Starlight 十二周年！每年 10 月 4 日，启动器会显示庆祝横幅与飘落的彩带、蛋糕，周年数按 2014 年起算。',
				},
				{
					'en-US':
						'Added a developer feature flag to preview the anniversary celebration at any time.',
					'zh-CN': '新增开发者功能开关，可随时预览周年庆效果。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1',
		version: '1.0.1',
		publishedAt: '2026-10-03',
		title: {
			'en-US': 'Starlight Launcher 1.0.1',
			'zh-CN': 'Starlight Launcher 1.0.1',
		},
		changes: {
			added: [
				{
					'en-US':
						'Instance backups: create deduplicated snapshots of an instance while it is closed, preview and restore them, exclude specific files or folders, and move the backup repository.',
					'zh-CN':
						'实例备份：在实例关闭时创建去重快照，可预览与恢复，支持排除指定文件或文件夹，并可迁移备份仓库。',
				},
				{
					'en-US': "Customize the launcher's UI font and monospace font in appearance settings.",
					'zh-CN': '在外观设置中自定义启动器界面字体与等宽字体。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed beta builds not auto-updating from beta9 to beta10 (prerelease versions were compared as text instead of by number).',
					'zh-CN':
						'修复 beta 版本无法从 beta9 自动更新到 beta10 的问题（预发布版本此前按文本而非数字比较）。',
				},
				{
					'en-US':
						'Fixed a cross-crate visibility issue that prevented the launcher from compiling with the ignore-SSL-errors option.',
					'zh-CN':
						'修复因跨 crate 可见性导致的编译失败，此前启用“忽略 SSL 证书错误”选项时无法编译。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta10',
		version: '1.0.1-beta10',
		publishedAt: '2026-10-02',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta10',
			'zh-CN': 'Starlight Launcher 1.0.1-beta10',
		},
		changes: {
			added: [
				{
					'en-US':
						'Reworked the instance-page tour into four steps covering content, files, worlds, and logs.',
					'zh-CN': '重做实例页导览，分为内容、文件、世界、日志四步。',
				},
				{
					'en-US':
						'When the install location is a drive root, the installer now creates a Starlight subfolder automatically.',
					'zh-CN': '安装位置选到盘符根目录时，安装器会自动创建 Starlight 子文件夹。',
				},
			],
			fixed: [
				{
					'en-US': 'Fixed the launcher UI scale reverting after a restart.',
					'zh-CN': '修复启动器界面缩放重启后恢复原状的问题。',
				},
				{
					'en-US': 'Fixed developer feature flags not saving.',
					'zh-CN': '修复开发者功能开关无法保存的问题。',
				},
				{
					'en-US':
						'Fixed instance group edits not saving for instances without an applied content set.',
					'zh-CN': '修复没有应用内容集的实例无法保存分组修改的问题。',
				},
				{
					'en-US':
						'Fixed the launcher crashing on startup when feature flags were out of sync between the frontend and backend.',
					'zh-CN': '修复前后端功能开关不同步导致启动器启动崩溃的问题。',
				},
				{
					'en-US': 'Fixed being unable to copy text inside the embedded skin site.',
					'zh-CN': '修复内嵌皮肤站中无法复制文本的问题。',
				},
				{
					'en-US': 'Fixed the onboarding prompt not dismissing when clicking anywhere.',
					'zh-CN': '修复导览提示点击任意位置无法关闭的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta9',
		version: '1.0.1-beta9',
		publishedAt: '2026-10-02',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta9',
			'zh-CN': 'Starlight Launcher 1.0.1-beta9',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed a crash on the minimal home layout caused by an unrecognized multiplayer feature flag (missing backend enum variant).',
					'zh-CN': '修复多人联机功能开关缺少后端枚举变体、导致精简主页报错的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta8',
		version: '1.0.1-beta8',
		publishedAt: '2026-10-02',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta8',
			'zh-CN': 'Starlight Launcher 1.0.1-beta8',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the sidebar navigation entries breaking after the screenshot center was added.',
					'zh-CN': '修复添加截图中心后侧边栏导航项损坏的问题。',
				},
				{
					'en-US':
						'Fixed being unable to install the StarLight hosted pack even after signing in (missing command permission).',
					'zh-CN': '修复登录后仍无法安装 StarLight 实例的问题（命令权限缺失）。',
				},
				{
					'en-US':
						'Fixed the launcher UI scaling not applying when changed (missing command permission).',
					'zh-CN': '修复修改启动器界面缩放后不生效的问题（命令权限缺失）。',
				},
				{
					'en-US':
						'Fixed several screenshot center actions failing due to missing command permissions.',
					'zh-CN': '修复截图中心部分操作因命令权限缺失而失败的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta7',
		version: '1.0.1-beta7',
		publishedAt: '2026-10-02',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta7',
			'zh-CN': 'Starlight Launcher 1.0.1-beta7',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added a screenshot center: browse screenshots across every instance, group them (custom groups, by instance, or by date), preview, edit (crop, rotate, annotate, censor), and export as ZIP.',
					'zh-CN':
						'新增截图中心：跨实例浏览截图，支持自定义/按实例/按日期分组，可预览、编辑（裁剪、标注、打码等）并导出为 ZIP。',
				},
				{
					'en-US':
						'Added the multiplayer (Terracotta) entry to the sidebar, behind a feature flag.',
					'zh-CN': '侧边栏新增多人联机（陶瓦）入口，由功能开关控制。',
				},
			],
			changed: [
				{
					'en-US':
						'Launcher UI scaling is now persisted in the backend and applied via native webview zoom, so it scales embedded pages correctly and keeps onboarding anchors aligned.',
					'zh-CN':
						'启动器界面缩放改为后端持久化，并通过原生 webview 缩放应用，可正确缩放内嵌页面且导览锚点不再偏移。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed the onboarding tour skipping its first step when the target anchor was missing.',
					'zh-CN': '修复导览首步在目标锚点缺失时被自动跳过的问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta6',
		version: '1.0.1-beta6',
		publishedAt: '2026-10-01',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta6',
			'zh-CN': 'Starlight Launcher 1.0.1-beta6',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the onboarding tour skipping steps automatically, getting stuck, or not navigating between steps; the tour bubble no longer covers the left navigation bar.',
					'zh-CN': '修复新手导览自动跳过、卡住或不跳转的问题；导览气泡不再遮挡左侧导航栏。',
				},
				{
					'en-US': 'Fixed the onboarding tour target on the minimal home layout.',
					'zh-CN': '修复精简主页下导览目标找不到的问题。',
				},
			],
			added: [
				{
					'en-US': 'Feature flag names in developer settings are now shown in Chinese.',
					'zh-CN': '开发者设置中的功能开关名现在显示中文。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta5',
		version: '1.0.1-beta5',
		publishedAt: '2026-10-01',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta5',
			'zh-CN': 'Starlight Launcher 1.0.1-beta5',
		},
		changes: {
			added: [
				{
					'en-US':
						'Reworked the onboarding tour, covering the home page, StarLight login, announcements, instance creation, discovery, skins, library, lab, downloads, and update settings in order.',
					'zh-CN':
						'重做了新手导览，依次介绍主页、StarLight 登录、公告、创建实例、发现内容、皮肤、实例库、实验室、下载与更新设置。',
				},
			],
			fixed: [
				{
					'en-US': 'Fixed the developer feature flags page rendering blank.',
					'zh-CN': '修复开发者“功能开关”页面空白的问题。',
				},
				{
					'en-US': 'Fixed a build error that prevented the launcher from compiling.',
					'zh-CN': '修复导致启动器无法编译的构建错误。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta4',
		version: '1.0.1-beta4',
		publishedAt: '2026-09-30',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta4',
			'zh-CN': 'Starlight Launcher 1.0.1-beta4',
		},
		changes: {
			fixed: [
				{
					'en-US': 'Fixed a build error in 1.0.1-beta3 that prevented the launcher from compiling.',
					'zh-CN': '修复 1.0.1-beta3 中导致启动器无法编译的构建错误。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta3',
		version: '1.0.1-beta3',
		publishedAt: '2026-09-30',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta3',
			'zh-CN': 'Starlight Launcher 1.0.1-beta3',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added a launcher UI scale setting under Appearance, which also helps when embedded pages are cut off.',
					'zh-CN': '在“界面与外观”中新增启动器缩放设置，同时可缓解内嵌网页被裁切的问题。',
				},
				{
					'en-US':
						'Added a one-time welcome announcement on first launch, with an entry in the home sidebar.',
					'zh-CN': '新增首次启动时的欢迎公告弹窗，并在主页侧栏提供入口。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed the browse page going blank without a CurseForge API key; the navigation tabs now stay visible.',
					'zh-CN': '修复未配置 CurseForge API Key 时浏览页整页空白的问题，导航栏现在保持可见。',
				},
				{
					'en-US':
						'Fixed the about page license links and the update changelog link to point at the correct repository.',
					'zh-CN': '修复关于页许可证链接与更新日志链接，改为指向正确的仓库。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta2',
		version: '1.0.1-beta2',
		publishedAt: '2026-09-28',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta2',
			'zh-CN': 'Starlight Launcher 1.0.1-beta2',
		},
		changes: {
			added: [
				{
					'en-US':
						'GitHub releases now include one complete update package for publishing to the StarLight skin site.',
					'zh-CN': 'GitHub 发布现会生成一个可直接发布到 StarLight 皮肤站的完整更新包。',
				},
			],
			fixed: [
				{
					'en-US': 'Improved the reliability of live logs and database switching.',
					'zh-CN': '提高实时日志与数据库切换的可靠性。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.1-beta1',
		version: '1.0.1-beta1',
		publishedAt: '2026-09-27',
		title: {
			'en-US': 'Starlight Launcher 1.0.1-beta1',
			'zh-CN': 'Starlight Launcher 1.0.1-beta1',
		},
		changes: {
			added: [
				{
					'en-US':
						'Added a one-time welcome announcement on first launch, covering the development team, the StarLight-only note, the rulebook update, and server connection addresses.',
					'zh-CN':
						'新增首次启动时的欢迎公告弹窗，包含开发团队、StarLight 专用说明、服规更新与服务器连接地址。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.0',
		version: '1.0.0',
		publishedAt: '2026-09-26',
		title: {
			'en-US': 'Starlight Launcher 1.0.0',
			'zh-CN': 'Starlight Launcher 1.0.0',
		},
		changes: {
			added: [
				{
					'en-US':
						'Enabled the built-in automatic updater. The launcher can now check for and install new versions from the update channel.',
					'zh-CN': '启用内置自动更新，启动器现在可以从更新通道检查并安装新版本。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed a crash on startup caused by the updater running before launcher state finished initializing.',
					'zh-CN': '修复了更新器在启动器状态初始化完成前运行导致的启动崩溃。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.0-beta15',
		version: '1.0.0-beta15',
		publishedAt: '2026-09-26',
		title: {
			'en-US': 'Starlight Launcher 1.0.0-beta15',
			'zh-CN': 'Starlight Launcher 1.0.0-beta15',
		},
		changes: {
			fixed: [
				{
					'en-US':
						'Fixed the launcher crashing on startup in 1.0.0-beta14 by temporarily reverting the built-in updater. The updater will be re-enabled after the crash is resolved.',
					'zh-CN':
						'修复 1.0.0-beta14 中启动器一打开就崩溃的问题：暂时回退了内置自动更新。待崩溃问题解决后会重新启用。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.0-beta14',
		version: '1.0.0-beta14',
		publishedAt: '2026-09-26',
		title: {
			'en-US': 'Starlight Launcher 1.0.0-beta14',
			'zh-CN': 'Starlight Launcher 1.0.0-beta14',
		},
		changes: {
			added: [
				{
					'en-US':
						'Enabled the built-in automatic updater, so the launcher can check for and install new versions from the update channel.',
					'zh-CN': '启用内置自动更新，启动器现在可以从更新通道检查并安装新版本。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed the updater manifest download URL and release ordering so update checks succeed.',
					'zh-CN': '修复更新清单的下载地址与发布顺序，更新检查现在可以成功。',
				},
				{
					'en-US': 'Updated the signing key pair used to sign update packages.',
					'zh-CN': '更新了用于签名更新包的密钥对。',
				},
			],
			changed: [
				{
					'en-US': 'Removed upstream release announcements prior to 1.0.0-beta1.',
					'zh-CN': '移除了 1.0.0-beta1 之前的上游版本公告。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.0-beta13',
		version: '1.0.0-beta13',
		publishedAt: '2026-09-25',
		title: {
			'en-US': 'Starlight Launcher 1.0.0-beta13',
			'zh-CN': 'Starlight Launcher 1.0.0-beta13',
		},
		changes: {
			added: [
				{
					'en-US': 'Installing a modpack now lets you choose the game directory.',
					'zh-CN': '一键安装整合包时现在可以选择游戏目录。',
				},
				{
					'en-US': 'Approved (hosted) modpack sync and StarLight instance mode were added.',
					'zh-CN': '新增获批整合包同步与 StarLight 实例模式。',
				},
				{
					'en-US':
						'Added the skin editor, improved font settings, and polished the about page (including an easter egg).',
					'zh-CN': '新增皮肤编辑器、改进字体设置，并完善关于页（含彩蛋）。',
				},
			],
			changed: [
				{
					'en-US': 'The about page now plays a looping wither victory animation.',
					'zh-CN': '关于页现在会播放循环的凋灵胜利动画。',
				},
			],
			fixed: [
				{
					'en-US':
						'Fixed several issues when importing an instance from a .minecraft folder (content copy, version isolation, symlinks, loader version detection).',
					'zh-CN':
						'修复从 .minecraft 文件夹导入实例的多项问题（内容复制、版本隔离、符号链接、加载器版本识别等）。',
				},
				{
					'en-US': 'Fixed the instance log view stopping updates and overlapping log lines.',
					'zh-CN': '修复实例日志窗口停更与日志行重叠的问题。',
				},
				{
					'en-US':
						'Fixed hosted (SLS) instances leaving external data behind on delete and reusing the same folder on reinstall.',
					'zh-CN': '修复 SLS 实例删除残留外部数据、重装共用同一文件夹的问题。',
				},
				{
					'en-US':
						'Fixed the sidebar player picker not appearing right after signing in to the skin site.',
					'zh-CN': '修复登录皮肤站后侧栏玩家选择器未立即显示的问题。',
				},
				{
					'en-US':
						'Fixed launches getting stuck and the player picker not reappearing when not signed in to the skin site.',
					'zh-CN': '修复未登录皮肤站时启动卡住且不再弹出玩家选择的问题。',
				},
				{
					'en-US': 'Fixed various skin site login, player list sync, and display issues.',
					'zh-CN': '修复皮肤站登录、玩家列表同步及若干显示问题。',
				},
			],
		},
	},
	{
		id: 'launcher-1.0.0-beta1',
		version: '1.0.0-beta1',
		publishedAt: '2026-09-13',
		title: {
			'en-US': 'Starlight Launcher 1.0.0-beta1',
			'zh-CN': 'Starlight Launcher 1.0.0-beta1',
		},
		changes: {
			changed: [
				{
					'en-US':
						'The launcher has been rebranded from Axolotl Launcher to Starlight Launcher, with a new icon and a refreshed about page.',
					'zh-CN':
						'启动器已从 Axolotl Launcher 更名为 Starlight Launcher，并更换了全新图标与关于页。',
				},
				{
					'en-US':
						'The "Powered by" and copyright notices now correctly credit Axolotl Launcher as the upstream project.',
					'zh-CN': '版权与 "Powered by" 署名现在正确标注上游项目 Axolotl Launcher。',
				},
				{
					'en-US': 'The developer list on the about page now shows Ax_Tps and Disy920.',
					'zh-CN': '关于页的开发组现在显示 Ax_Tps 与 Disy920。',
				},
			],
			added: [
				{
					'en-US':
						'A "Starlight" entry was added to the sidebar, which embeds the StarLight skin site.',
					'zh-CN': '侧边栏新增「斯达莱特」入口，内嵌 StarLight 皮肤站。',
				},
				{
					'en-US':
						'A launch progress panel was added to the home sidebar, showing the current launch stage and progress.',
					'zh-CN': '主页侧边栏新增启动进度面板，显示当前启动阶段与进度。',
				},
				{
					'en-US':
						'An easter egg mini-game (star merge) was added, reachable via the secret code "starlight", the Konami code, or a long press on a developer name on the about page.',
					'zh-CN':
						'新增彩蛋小游戏（下界之星合成），可通过暗号 starlight、Konami 秘技或长按关于页开发者名字触发。',
				},
			],
			removed: [
				{
					'en-US':
						'The hard-coded Starlight official server was removed from "Pinned servers"; only servers you favorite yourself are shown now.',
					'zh-CN':
						'移除了「固定的服务器」中写死的 Starlight 官方服务器，现在只显示你自己收藏的服务器。',
				},
				{
					'en-US':
						'The swimming axolotl animation on the about page was replaced with a static nether star.',
					'zh-CN': '关于页中游动的美西螈动画已替换为静止的下界之星。',
				},
			],
			fixed: [
				{
					'en-US':
						'Minecraft now launches in a maximized window when the maximize option is enabled.',
					'zh-CN': '启用最大化选项后，Minecraft 现在会以最大化窗口启动。',
				},
			],
		},
	},
]

export function getAnnouncementByVersion(version: string | null | undefined) {
	if (!version) return undefined
	return launcherAnnouncements.find((announcement) => announcement.version === version)
}

export function getAnnouncements(): readonly LauncherAnnouncement[] {
	return launcherAnnouncements
}

export function getAnnouncementById(id: string) {
	return launcherAnnouncements.find((announcement) => announcement.id === id)
}

export function getLocalizedAnnouncementText(
	text: LocalizedAnnouncementText,
	locale: string,
): string {
	return locale === 'zh-CN' ? text['zh-CN'] : text['en-US']
}
