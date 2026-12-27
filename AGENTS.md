# 晴海湾协作指南

## 接手项目

先读 README.md、CHANGELOG.md 和 HANDOFF.md。用 git status 和 git log -5 查看当前分支、未提交修改和最近完成的任务。确认本次要做的事，保留其他人的进行中修改。多人或多个助手同时开发时，每个任务用独立分支和独立工作目录，合并前同步 main。

## 本地开发

- 在 work/ 下运行 npm ci、npm run build 和 npm test。依赖已安装且锁文件未改时可跳过安装。使用 Node.js 20 或更新版本。
- 直接编辑 work/ 下的源文件。outputs/ 是构建目录，重新构建会覆盖成品。构建后可直接打开 outputs/晴海湾.html。
- 保留单文件离线运行能力和中文操作界面。画面以暖色天空、低多边形海湾、清晰的仪表与可辨识的打击反馈为主。尽量复用现有系统。
- 键位变更要兼顾自定义布局及旧存档。bindings.js 中动作标识沿用历史按键名，KeyF 表示全屏动作，默认物理键为 O。不要用动作名推断实际按键。
- 游戏规则放在 sim.js 和 session.js 内。联机由服务端判定，协议变更要同时核对 lan.js、server.js 和 SESSION.md。
- 不要提交本机音乐、浏览器配置、令牌、临时截图或带房主凭据的链接。未经授权不要发布站点、开放端口或改动仓库权限。

## 验证与交接

根据修改内容选择 BUILD.md 中的测试。`npm test` 现已包含 `combat.test.mjs`（4AAM / 高 G / 昼夜 / Alt / 输入回归）与 `multimode.test.cjs`（多模式联机与队伍名额）。改动输入时验证左右 Shift、Z、Alt、重映射和释放。改动画质时记录浏览器、视口和画质。改动联机时运行 `multimode.test.cjs` 与 `lantest.cjs`。不能运行的测试要说明原因。

**每次改动代码后，提交前必须同步更新 `CHANGELOG.md` 和 `HANDOFF.md`**（注明已完成内容、实际验证和待核实问题；涉及联机协议、玩法或按键变更时同步更新 `SESSION.md`、`README.md` 与 `PLAY.txt`）。提交前检查 diff 和未跟踪文件。提交信息写清用户能感知的变化。
