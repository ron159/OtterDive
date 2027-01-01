# OtterDive 验证指南

[任务入口](AGENTS.md) · [开发指南](DEVELOPMENT.md)。以下命令按标注的工作目录执行，先挑涉及的行。修复要覆盖原复现和失败分支，确认过滤器实际命中用例。只有文档变动时核对路径、锚点、符号、命令来源和 Git 差异即可，另查未跟踪及忽略状态。

## 环境与运行

- 根目录使用 Rust stable（edition 2024）。桌面层需平台工具链和 WebView，Windows 需 WebView2，Linux 依赖包跟随 [Checks 的 Rust 作业](.github/workflows/checks.yml)。
- 前端目录为 [crates/otterdive-app/frontend](crates/otterdive-app/frontend)，命令见 [package.json](crates/otterdive-app/frontend/package.json)。[锁文件](crates/otterdive-app/frontend/package-lock.json) 中 Mermaid、其解析器和 Commander 要求 Node ≥22.12.0。建议跟 CI 使用符合要求的 Node 22，README 的 Node 20.19 下限已过时。
- 全新前端环境用 `npm ci`。它会重建 node_modules，勿与同目录测试、开发服务器或构建并跑。锁文件不变且依赖齐备时可复用。不要让并行任务覆盖同一个 dist、预览端口或样例目录。不同构建参数需要隔离时分开 `CARGO_TARGET_DIR`，记录冷、热缓存。
- 前端 `npm run dev` 启动 Vite，`npm run build` 做 TypeScript 检查和打包。桌面开发按 [README](README.md#本地开发) 在 `crates/otterdive-app` 用 `cargo tauri dev`（需 Cargo 版 Tauri CLI 2）。[Tauri 配置](crates/otterdive-app/tauri.conf.json) 已有启动钩子，不要同时再占用 1420。需要分开排查时先启动前端，再从根目录执行 `cargo run --locked -p otterdive-app`（调试模式）。启动桌面程序前隔离用户数据，注意单实例可能转交给已运行的应用。

## 按模块检查

### 写入与恢复

| 目录 | 命令 | 关注点 |
| --- | --- | --- |
| 根 | `cargo test --locked -p otterdive-core --test encoding_replace_safety` | 有损输入、编码、链接、替换与撤销，平台条件用例要在对应系统跑 |
| 根 | `cargo test --locked -p otterdive-app save_as`、`cargo test --locked -p otterdive-app file_revision`、`cargo test --locked -p otterdive-app session_store` | 另存别名、同大小替换、会话事务与初始化 |
| 前端 | `npm run test:auto-save`、`npm run test:external-files`、`node --test tests/persistenceFeedback.test.mjs tests/reopenClosedDocuments.test.mjs` | 调度、外部变化、失败提示、重开标签 |

`test:auto-save` 用正则检查源码。涉及写盘需在隔离桌面环境用临时文件验证。覆盖未命名草稿、Markdown 即时编辑、只读、延迟和失焦、保存中继续编辑、外部改删、关闭取消与退出重开。比较原始字节、BOM、换行、dirty 和恢复内容。模拟写入失败时确认原件与新编辑均可找回。

### 搜索与性能

| 目录 | 命令 | 关注点 |
| --- | --- | --- |
| 根 | `cargo test --locked -p otterdive-core --test full_document --test stream_search --test performance_paths`、`cargo test --locked -p otterdive-app paged_document` | 编解码、分页、源位置、取消、截断、文件替换 |
| 前端 | `node --test tests/pagedDocument.test.mjs tests/pagedScroll.test.mjs tests/logViewer.test.mjs`、`npm run test:search-results` | 滚动、关闭后迟到结果、日志窗口、结果导航 |
| 根 / 前端 | 根执行 `cargo test --locked -p otterdive-core --test analyse_engine --test analyse_profile`，前端执行 `npm run test:analyse` | 规则、配置、面板状态。按 [Analyse 参考](tests/analyse-compat/REFERENCE.md) 区分功能回归与 Windows 二进制对照，禁止引入上游实现或 XSD |

大文件在阈值两侧测试，放置未加载的尾部命中，核对 CRLF、中文、emoji、跨块和超长行。工作区替换额外测预览后外改、部分失败和撤销。

按[批量打开矩阵](tests/open-performance/README.md)生成数据时，在每组示例命令末尾追加 `--output "<独立空目录>"`，替换为各自的新路径。[生成脚本](crates/otterdive-app/frontend/scripts/generate-open-performance-fixtures.mjs)默认复用固定临时目录，会重写同名样例。前端 `npm run test:performance` 检查行为，`node scripts/benchmark-frontend-hotpaths.mjs` 只测局部路径。同机同构建模式重复对比首个可编辑时间、总耗时、长任务和可用内存指标，注明波动和无法采集项。

### 交互与平台

- 前端设置与偏好迁移用 `node --test tests/workbench.test.mjs tests/settingsLifecycle.test.mjs`。主题与动效用 `node --test tests/themePresets.test.mjs tests/uiMotion.test.mjs`。
- 其他前端改动按需选 `npm run test:keybindings`、`npm run test:markdown`、`npm run test:outline`、`npm run test:formatters`。Markdown 另查即时、源码、分屏、阅读间切换后的正文、选区、滚动及焦点。
- 浏览器回归按 [Checks](.github/workflows/checks.yml) 在前端构建后用 `npm run preview -- --strictPort`，另一个终端从前端执行 `node scripts/verify-menu-browser.mjs` 和 `node scripts/verify-search-workflows.mjs`。需 Chrome、中文字体和独立安装的 Playwright。照工作流设置 `PLAYWRIGHT_MODULE` 指向其 index.mjs，`BROWSER_EXECUTABLE` 与 `CHROME_EXECUTABLE` 指向 Chrome。两脚本模拟原生 IPC。
- 设置页可加跑 `node scripts/verify-settings-controls.mjs`，默认需 Chromium 与 WebKit。显式设 `SETTINGS_QA_URL=http://127.0.0.1:1420`（脚本默认 1421）和 `SETTINGS_QA_ARTIFACT_DIR` 到新临时目录，避免覆盖 tasks 下的历史材料。
- 在受影响系统的原生窗口复核 1440×900 与最小 1024×640、缩放、亮暗和跟随系统、自定义色、键盘与输入法、读屏焦点和减少动效。检查 macOS 菜单与交通灯、Windows 标题栏、Linux WebKitGTK。浏览器平台参数不能证明原生行为。[Windows 系统集成](crates/otterdive-app/src/shell_integration.rs) 受 `custom-protocol` 控制，开发模式禁用。资源管理器菜单和默认应用候选需在隔离的 Windows 安装环境验证。

## 集成与交付

负责人合并各模块改动后，在最终代码上完整复跑 [Checks](.github/workflows/checks.yml) 对应项目。前端 `npm ci`、`npm test`、`npm run build` 和上述两项 Chrome 工作流，根目录 `node --test scripts/*.test.mjs`、`cargo test --workspace --locked`。Checks 在 PR 和 main 推送触发，前端跑 Ubuntu，Rust 跑 Ubuntu 与 Windows。同一 ref 的旧运行可能取消，核对目标 SHA 和最终状态。

仅在发布授权范围内按 [Release](.github/workflows/release.yml) 核对 Windows x64、macOS ARM64、Linux x64。桌面 release 构建必须带 `--features custom-protocol`（[编译保护](crates/otterdive-app/src/main.rs)）。手动分支验证构建使用 [validation 配置](crates/otterdive-app/tauri.validation.conf.json)，不会验证正式更新签名。勿用版本标签做演练。

发布前在目标平台用隔离安装和旧版数据副本走打开、修改、保存、重启恢复及相关功能。核对版本与提交、安装包架构、完整性、签名及更新清单选择，按安装格式实测升级。macOS 临时签名、Apple 公证和应用更新签名分别报告。没有目标设备或只有打包结果时列为未实测。
