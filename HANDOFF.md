# 接力记录 · main（v1.6.0）

仓库地址：https://github.com/clearbay-studio/qinghai-bay（完整按时间倒序提交变更见 [CHANGELOG.md](CHANGELOG.md)）。

## 当前可用

已有自由混战、4 对 4 小队空战、穿越计时、自由飞行、人机单挑，以及多模式局域网联机（**1V1 狗斗 / 多人混战 / 小队空战**，最多 8 席、空位由 AI 补齐；小队支持自由选队、自动平衡选队与房主自定义蓝红人数上限）。支持三款战机、**4AAM 四目标齐射**（`U` / 鼠标中键）、**高 G 急转**、五档天色（含**动态昼夜**循环）、三渲二战机 + 轻量化 HUD（天空 / 远山 / 海面为原版质感）、可靠的 `Alt` 按住环视、默认 WASD 转向预设、自定义键位、无限航炮、屏幕键位提示、定格摄影及本机配乐可选打包 / 导入。单机可直接通过 [GitHub Pages 网页直玩](https://clearbay-studio.github.io/qinghai-bay/)（`gh-pages` 分支托管公开版单机 HTML）或双击构建后的 HTML（离线时自动禁用联机入口），联机由 Node.js 房主程序提供页面。

## 最近改动

- **网页直玩入口与动态配乐提示**：新增 `docs/play.svg` 并于 `README.md` 下载按钮旁并排接入 GitHub Pages 网页直玩入口（`https://clearbay-studio.github.io/qinghai-bay/`，由独立 `gh-pages` 分支托管 `npm run build:release` 生成的公开版单机 HTML）；`work/index.html` 与 `work/jukebox.js` 新增 `#lobbyNote` 动态文案，本机打包自选配乐时直接显示当前内嵌曲名，公开版保持《晚霞》《破空》提示不变。
- **v1.6.0 正式版发布与 README 焕新**：版本号升至 `1.6.0`（`work/package.json`、`work/package-lock.json`、`work/index.html`）；新增 `work/build.cjs --builtin-music` 与 `npm run build:release`，保证公开版 `Qinghai-Bay.zip` / `Qinghai-Bay.html` 仅内嵌内置配乐（本机 `work/custom-*.mp3` 保留不受影响）；重拍 `docs/` 6 张 v1.6 实机截图并更新 `docs/download.svg`、`README.md` 与 `PLAY.txt`。
- `58b50dc`：修复 `Alt` 按住环视（飞行中阻止浏览器菜单抢焦点、兼容 `AltLeft` / `AltRight` / `AltGraph` 与修饰键恢复、环视与 `WASD` 转向解耦、顶部显示「环视中 · 移动鼠标观察」），并在 `work/combat.test.mjs` 新增 `Alt` 识别及 `K` / `U` 不触发加速回归测试。
- `b6a92e7`：精准回退 `65509d3` 中的天空日晕、远山灰雾与海面着色改动，恢复原版天空 / 远山 / 海面质感，保留轻量化通透 HUD 与全战机三渲二。
- `65509d3`：全战机统一三渲二材质并轻量化 HUD（天空 / 海面 / 远山部分已在 `b6a92e7` 回退）。
- `9f68f43`：粒子与尾迹对象池化并适配高刷新率显示；小队空战联机新增蓝 / 红队自由选队、自动选队及房主自定义蓝 / 红人数上限（各 1~7 人、总上限 8 人，超额自动重平衡），扩展 `work/multimode.test.cjs`。
- `d6ddb7f`：局域网联机从仅 1V1 扩展为支持 1V1 狗斗 / 多人混战 / 小队空战，单机离线打开自动禁用联机入口；开房窗口标题更新（文件名保留 `晴海湾-双人开房.cmd` 兼容旧脚本）；新增 `work/multimode.test.cjs`。
- `eeccd95`：新增第 5 档「动态昼夜」180 秒平滑循环、4AAM 四目标齐射（动作 `Salvo`，默认 `U` / 鼠标中键，11 秒冷却，自动迁移旧存档）与能量限制的高 G 急转；新增 `work/combat.test.mjs`。
- `1e98864`（v1.5 后续）：默认键位预设改为「WASD 转向」（保留经典鼠标转向预设）；`work/build.cjs` 新增可选的本机配乐打包支持（`work/custom-action.mp3`、`work/custom-calm.mp3`，已 `.gitignore` 忽略）。
- `67d7ac4` / `87c14d0` / `f259fb9`（v1.5）：统一首页 ZIP 下载入口，正式版支持本地双曲导入与大厅配乐，补充五种玩法实机截图与说明。
- `e491610`（v1.4）：首个仓库版本，含五种离线模式、局域网 1V1 狗斗（`duel` 一命制）及基础渲染与画质调节。

## 已验证和待核实

- 已通过 `npm run build:release` 生成不含本机自选配乐的公开版 `outputs/晴海湾.html`（仅内嵌《破空》《晚霞》）并打入 `outputs/Qinghai-Bay.zip` 发布至 GitHub Release `v1.6.0`；全部 6 张 `docs/` 截图已在无头 Chromium 149 下重拍并人工复核。
- `npm test` 现覆盖全部 7 组自动化测试：`physics.cjs`、`simtest.cjs`、`racetest.cjs`、`goldtest.cjs`、`sessiontest.cjs`、`combat.test.mjs`、`multimode.test.cjs`（已通过）。
- `combat.test.mjs` 覆盖 4AAM 齐射、高 G 急转、动态昼夜相位、`Alt` 键位识别、旧键位迁移及 `K` / `U` 不触发加速回归；`multimode.test.cjs` 覆盖多人混战、自由 / 自动选队、自定义 2v3 名额、缩减上限重平衡与 `duel` 第 3 人 `4003` 拒连。
- 待用户本机确认：旧浏览器存档里 `K` / `U` 的实际键位绑定（源码与自动测试已确认默认配置下不会触发加速或加力）。
- 此前 v1.5 已在独立 Chrome、Firefox 会话验证本地双曲导入、重映射、加力与本机回环 `lantest.cjs`；默认混战开局短测（独立 Firefox 1600 × 900、像素比 1.5）：旧版精细约 43 FPS，自动约 64～69 FPS（渲染宽度由 2300 降到 1920，含分辨率差异）。
- 跨两台实体电脑的局域网实测、公网房间和移动端触控尚未实现或验证。单机版已通过 GitHub Pages 提供在线直玩，多人联机仍由本地 Node.js 房主程序提供。

## 开始下一项任务

先同步最新提交并阅读 `README.md`、`CHANGELOG.md` 与本页，明确本次目标和验收方法。**每次改动代码后，请同步更新 `CHANGELOG.md` 与本页（若涉及协议、玩法或按键变更，同步更新 `SESSION.md`、`README.md` 和 `PLAY.txt`）。**
