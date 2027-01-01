# OtterDive 开发指南

[任务入口](AGENTS.md) · [验证指南](TESTING.md)。路径从仓库根起。下文描述当前实现，数字用于定位边界和回归样例。改动这些边界前先核对源码和[用户说明](README.md)。

## 模块和接口

| 位置 | 从哪里跟踪 |
| --- | --- |
| [前端](crates/otterdive-app/frontend) | Vite、严格模式 TypeScript、原生 DOM。按 `index.html` 的元素 ID 查 `src/main.ts` 绑定、状态和渲染。下文的 TS 和 CSS 文件均在这里的 `src/`。 |
| [桌面层](crates/otterdive-app/src) | Rust 2024，`main.rs → app.rs::run`。Tauri 2 注册命令、管理服务和窗口。文件对话框、平台菜单、SQLite、后台任务在这一层。 |
| [核心层](crates/otterdive-core/src) | `lib.rs` 导出文档、编解码、文件、搜索替换和 Analyse。桌面层依赖核心层，保持核心可独立测试，不引入 WebView 或 Tauri 状态。 |

- **命令**。先查 `registerAppCommands`、`bindWorkbenchActions`、`commandIsAvailable`、`keybindings.ts`。复用可用性判断，核对菜单、命令面板、快捷键和 macOS 原生菜单。副编辑器有自己的目标，避免操作错误标签。
- **跨进程**。从 `invoke` 字符串追到 `app.rs` 的 `generate_handler!` 和对应命令。双向核对参数嵌套、Serde 字段名（常用 camelCase）、可空值、事件结束条件及错误分支。改协议同时更新调用方、模拟 IPC 和测试。权限变化检查 `crates/otterdive-app/capabilities/` 与 Tauri 配置。
- **运行与释放**。重 I/O 参考 `open_path` 的 `spawn_blocking`，耗时格式化参考 `codeFormatterWorker.ts`。不要持锁跨异步等待。批量打开用 `openBatch.ts` 的 `mapWithConcurrency`，保留活跃项优先、返回顺序和单项失败隔离。关闭或切换时按所有权撤销定时器、监听与请求，释放失效模型、编辑器和 Worker，异步回调检查对象仍有效。
- **失败**。Rust 沿用 `Result`，在命令边界补操作上下文。前端区分取消、跳过和失败，持久化失败参考 `reportPersistenceError`，同项成功后再清提示。`log` 是有界内存记录，不能代替用户可见错误或持久化证据。日志和报告避免正文、凭据及不必要的本机路径。
- **依赖**。优先复用 workspace 与前端现有依赖。升级核对对应清单与锁文件、平台条件、包体和回退路径。Muya 来自前端 `vendor/marktext-muya/`，同步前核对 `UPSTREAM.json`、`LICENSE`、`integration.patch` 和 [同步脚本](scripts/sync-marktext-muya.ps1)，保留本地集成。

## 文件和会话

**普通打开**从 `main.ts::openPath → open_path → load_path` 跟踪。读前后核对磁盘版本，小文件走 `LoadedDocument::open`。Monaco 模型可以延迟创建，读正文用 `documentText`。Markdown 即时编辑还要在保存或切换前核对 `syncMarkdownModelFromEditor`，避免使用过期模型。

**保存必须保持以下行为**，适用于 `saveDocument → app.rs::save_document → document.rs::Document::save_as`。

1. 只读拒写，同一文档防重入。另存为同时防其他标签已打开、正在保存的路径及文件别名。原路径外部修改或删除时自动保存让路，手动覆盖需确认。保留 `file_revision.rs` 身份检查和写前版本复核。版本检查与替换之间仍存在竞态，不能承诺跨进程互斥。
2. 区分按编码重读与转换写出，保留源编码、目标编码、BOM 和换行语义。解码损坏或目标无法表示时保护原件。已有文件由 `fs.rs::replace_file_atomically` 解析符号链接、同目录临时写入、保留权限并同步后替换。注意 macOS 扩展属性与 ACL、Windows 打开中的读句柄。新建路径当前走 `fs::write`。
3. 保存成功仅确认发出的版本。等待期间正文、编码或行尾再变，保持 dirty 和恢复保护。延迟与失焦两条入口 `scheduleAutoSave`、`saveOnFocusChange` 均复用保存链，核对恢复中、移动中、无路径、只读和外部冲突等条件。

**分清三种落盘**。保存源文件、写会话、保存恢复与历史副本各有失败路径。后两者位于应用数据目录。关闭磁盘自动保存不应连带关闭恢复。

- `saveSession` 经 `sessionWriteQueue` 调用 `save_session`。桌面层 `session_store.rs` 用 `otterdive.db` 保存单行 JSON（当前上限 16 MiB），含路径、临时草稿和偏好。旧 `session.rs` 未在 `main.rs` 挂载。
- `workbench.rs` 在 `workbench.db` 管理快照。修改 `recoveryQueue` 或历史保留时核对草稿 ID、另存后的键迁移、用户明确丢弃及预算清理。启动顺序见 `restoreSession → restoreRecoverySnapshots → openStartupArgs`。关标签查 `confirmDocumentCanClose`，退出查 `requestWindowClose → confirmCloseAll → flushSessionBeforeClose`，保留在途写入、再次编辑和失败处理。

### 偏好与迁移

新工作台偏好从 `workbenchPreferences.ts` 类型、默认值和归一化开始，接入 `workbenchSettings.ts` 和 `updateWorkbenchPreferences`。核对 `restoreSession` 与 `saveSession`，验证旧快照缺字段、非法值和重启。改数据库结构时分别检查会话 JSON 版本与数据库版本，先设计旧数据迁移、失败恢复与降级策略。

## 分页和搜索

- **普通打开的大文件**。核心 `document.rs` 中编辑阈值 20 MiB，超过即走只读分页。整篇加载保护值 32 MiB 不能用作编辑阈值。桌面层 `paged_document.rs` 每次约 256 KiB，`pagedDocument.ts` 最多保留三页。保留版本、请求 ID、取消与 generation 检查，处理跨页多字节字符、CRLF 和长行。禁止以局部模型另存或导出全文。
- **当前或已打开文档**。普通文档查内存编辑内容。分页全文查找沿 `searchPagedDocuments → stream_search.rs::start_document_search → fs.rs::search_file_with_matcher` 查磁盘源，前后核对版本。适用的 UTF-8 查询可按块搜，回退可能完整解码。原始文件上限 2 GiB，每个分页文件最多 10 万命中。不要混用字节偏移、UTF-16 列和窗口行号，见 `utf8Offsets.ts`。独立 `logViewer.ts` 只查约 2 MiB 的显示窗口。
- **工作区**。`start_workspace_search → search_directory_stream` 分批返回。保留取消后的已有结果，以及截断、跳过、失败提示。目录上限为 10 万命中或 32 MiB 预览。替换走 `previewWorkspaceReplace → applyWorkspaceReplace → undoWorkspaceReplace` 对应命令。`fs.rs::preview_directory_replace` 取配置文件大小上限和 20 MiB 中的较小值。保留用户预览确认、预览 ID、选择范围与原字节校验，串行应用和撤销。可能部分成功，逐项报告，不能当作跨文件事务。
- **Analyse**。从 `analysePanel.ts`、`analyseState.ts` 追到桌面层 `analyse.rs` 的 `run_analyse` 和 `run_analyse_path`，再到核心 `analyse/`。路径输入需要读盘时由 `read_text_cancellable` 完整解码。源文件可能被外部截断，[mmap 只用于受控基准](tests/analyse-compat/benchmarks/README.md)。核对取消、结果分块与释放、[兼容性证据](tests/analyse-compat/REFERENCE.md)。

## 交互和外观

[DESIGN.md](DESIGN.md) 描述设计目标。[编辑器规则](design-system/otterdive/pages/editor.md) 明确覆盖旧 [Master](design-system/otterdive/MASTER.md) 的深色作品集方案。保留紧凑桌面布局和不透明编辑画布。旧色值、统一浮窗示例与当前实现有差异，修改已有控件从以下实际入口开始。

- `index.html` 首屏和 `readInitialThemePreference` 缺省跟随系统，亮色是设计参照。复用 `themePresets.ts → applyThemePalette` 的 `--bg`、`--surface`、`--input-surface`、`--editor`、`--text`、`--primary`，以 `color-mix()` 派生状态。检查暗色、自定义色、Monaco 和 Markdown 同步。
- `styles.css` 的基准 UI 字号 14px，状态栏 12px，标签列表间距 4px、标签条 8px。沿用相邻组件、用户字体和中英文回退。计数用等宽数字。图标沿用 Lucide，纯图标按钮给可访问名称和提示，状态不能只靠颜色。
- 主编辑器当前查找用 `currentFindDock`，工作区搜索用右栏，结果按需显示。见 `toggleFindOpen`、`openCurrentFind` 和 `closeFind`。设置页用 `openSettingsPage` 隔离工作区与 Muya 焦点，`closeSettingsPage` 恢复编辑焦点。保留键盘导航、可见焦点、Esc 和读屏语义。
- Markdown 即时编辑与预览从 `markdownEditor.ts` 查起，大纲见 `documentOutline.ts`，滚动联动见 `scrollSync.ts`。沿用现有转义与资源路径检查。图表依赖按需加载，避免让普通文本也拉取渲染器，见前端 `vite.config.ts`。
- `uiMotion.ts` 区分 macOS、Windows、其他平台。保留 macOS 原生菜单和标题栏留白、Windows 窗口控件及 Linux 通用路径。动效只解释状态，优先透明度与变换，兼容减少动态效果、强制色和高对比度。
