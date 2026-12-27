# 晴海湾 | QINGHAI BAY

## 运行与构建

成品为 outputs/晴海湾.html。直接双击即可离线运行，建议电脑端 Chrome 或 Edge，打开浏览器硬件加速。游戏需要 WebGL 2 和键盘鼠标。

如需修改，解压源码，在装有 Node.js 和 npm 的电脑上进入 work 文件夹执行以下命令。首次安装依赖通常需要联网。本次开发环境为 Windows 和 Node.js 25.8.1。

```sh
npm ci
npm run build
npm test
```

构建脚本使用 esbuild 将 JavaScript、Three.js、天空贴图 sky.png 和配乐 dusk.mp3 与 action.mp3 内嵌到单文件，输出到上一级的 outputs 文件夹。每次构建会更新同名成品。Three.js 的许可在源码和成品中保留。若本机放置了 `work/custom-action.mp3` / `work/custom-calm.mp3` 且需要构建不含本机自选配乐的公开版成品，请执行 `npm run build:release`（即 `node build.cjs --builtin-music`）。仓库的 `gh-pages` 分支托管由 `npm run build:release` 生成的公开单机 HTML（仅含内置配乐，绝不包含 `custom-*.mp3`），供 GitHub Pages 在线直玩。

构建还会生成「晴海湾-房间.cjs」与「晴海湾-双人开房.cmd」。在 Windows 上将这两个文件和 HTML 放在同一目录，双击开房脚本。房主需要 Node.js 20 或更新版本，访客只需浏览器。开房脚本通过 PATH 查找 node。ws 模块与许可已经随 CJS 打包。

## 音乐选择

音乐选择和大厅配乐已包含在正式构建里。使用 `node musictest.cjs` 验证双曲导入和大厅音乐切换。传入 `--firefox` 可同时验证 Firefox，浏览器安装方法见下文。自动化测试默认只使用仓库自带的两段音频模拟本地选曲。

## 从哪里改

- index.html 与 main.js 负责入口、输入、相机、摄影和音频。
- rush.js 负责动态视野、速度线、导弹建模和曳光效果。视野和镜头震动各自可调，弹道、命中测试在 sim.js 内完成。
- edgekeys.js 按模式生成屏幕两侧的快捷键，监听按下与松开。H 为默认切换键，可在镜头与系统里改键。
- bindings.js 负责两种键位预设、冲突互换、按键提示及本地存储。以原按键码为逻辑动作名，main.js 把键盘和鼠标输入统一转换为这些动作后再提交给模拟层。Esc 和 Enter 保留。
- action.mp3 为「破空」，用于混战、小队、狗斗和计时。dusk.mp3 为「晚霞」，用于大厅和自由飞行。主菜单或暂停页可调整曲目和音量。
- jukebox.js 管理本地曲目的试听、选取和浏览器缓存。#buckshot、#ambre 启动片段仅关闭游戏内配乐并选择初始模式，外部播放由交付目录中独立的 Windows 入口交给本机网易云音乐客户端。源码与游戏均不含用户音乐。个人外部播放器启动脚本不随源码分发。
- server.js 启动一个仅提供游戏页面和房间同步的局域网服务。lan.js 负责连接、交换状态、视角转换和插值。
- session.js 提供固定时间步、分席输入和状态快照。联机接口与本地测试示例见源码包根目录 SESSION.md。
- sim.js 管理飞行、对战和 AI。fleet.js 管理机体参数，jet.js 创建飞机网格。
- world.js、weather.js、airspace.js 与 common.js 负责地图、天空、云区、遮挡和数学工具。
- impacts.js 负责坠海水雾以外的飞溅粒子、涟漪、残片和坠毁后运镜。飞行、目标预测和碰撞判定保留在 sim.js。
- hud.js 绘制飞行仪表。race.js 定义光环和计时，courseview.js 渲染赛道及个人最佳影子。

## 回归测试

`npm test` 依次运行全部 7 组自动化测试：`physics.cjs`、`simtest.cjs`、`racetest.cjs`、`goldtest.cjs`、`sessiontest.cjs`、`combat.test.mjs` 和 `multimode.test.cjs`。它们覆盖物理、对局、赛道、计时参考线（`goldtest.cjs`）、多席位输入模拟、4AAM / 高 G / 动态昼夜 / `Alt` 与输入回归（`combat.test.mjs`），以及多模式局域网联机与队伍人数上限重平衡（`multimode.test.cjs`）。以下是可选的离线浏览器测试，先构建后在 work 下逐项执行。默认使用 Windows 标准安装位置的 Google Chrome。其他环境可设置 CHROME_PATH 或通过 Playwright 安装 Chromium。测试会在 work 下写入截图和测试照片，采用独立临时浏览器上下文。

```sh
node rendertest.cjs
node adaptivetest.cjs
node inputtest.cjs
node fullscreentest.cjs
node smoke.cjs
node controltest.cjs
node remaptest.cjs
node hinttest.cjs
node rushtest.cjs
node boosttest.cjs
node dogtest.cjs
node lantest.cjs
node localtest.cjs
node crashtest.cjs
node flyrace.cjs
node match.cjs --standard
node match.cjs --team
node screens.cjs
```

默认自动画质根据约 0.9 秒的帧率窗口调节分辨率。连续两次低于 54 FPS 降低一档，连续十二次达到 59 FPS 才尝试上调。自动模式最大渲染宽度 1920，像素上限约 207 万。菜单和定格摄影不参加采样。
adaptivetest.cjs 用受控时间步验证降档、固定画质与本地保存。inputtest.cjs 检查单双侧 Shift、漏键恢复、备用键、旧布局和帧率开关。若要加入独立 Firefox 测试，在 work 目录执行以下命令。首次安装浏览器需要联网。

```sh
node node_modules/playwright-core/cli.js install firefox
node inputtest.cjs --firefox
node bench.cjs ff
node bench.cjs chrome
```

bench.cjs 默认测试当前成品，可追加待比较的 HTML 路径。测试在 1600 × 900 视口、1.5 倍像素比的独立无头浏览器下进行。默认混战开局后按住左 Shift 约 750 毫秒，松手后采集约 4.7 秒的帧间隔。运行时设备负载、视角、随机对手和驱动均可影响结果。

rendertest.cjs 对比三档固定渲染分辨率，并检查仪表清晰度、静止摄影和天空刷新。它在主菜单统计 WebGL 提交的三角形和绘制调用数量，这两项数据不能直接换算成帧率。

boosttest.cjs 测试持续开火、生命上限、规则切换与加力。lantest.cjs 启动仅绑定回环地址的临时房间，检查两客户端准备、视角、操作、暂停、离线和完整对局的胜负同步。浏览器使用 2 个独立会话。随后用两个自动客户端确认首架战机被击落后对局结束。测试结束后退出服务。

dogtest.cjs 验证人机单挑、三种难度、坠毁判负、首次击落、重新起飞与退出。

hinttest.cjs 检查四种模式的提示、高亮、开关、存档兼容和摄影。rushtest.cjs 读取 WebGL 投影矩阵，比较巡航、加速、加力和回收视野，验证变焦关闭、航炮与导弹绘制。

fullscreentest.cjs 检查全屏快捷键、两套预设、旧版键位迁移和冲突处理。

remaptest.cjs 覆盖预设、冲突互换、丢弃草稿、鼠标与键盘绑定、刷新读回、飞行中暂停改键、伤害反馈、配乐分流和恢复默认。脚本选用休闲难度，给 AI 对战留出足够时间。

localtest.cjs 用游戏自带 MP3 检查导入、保存、试听、自动换曲和移除，并验证外部模式的页面初始状态。它不会启动网易云音乐。

crashtest.cjs 通过方向键俯冲，观察仪表绘制的拉升提示、入水、复活倒计时与满血恢复。测试在本机离线浏览器里进行。

完整对局的胜负和耗时会变化。脚本检查能否正常结算、重开与返回，不要求玩家获胜。截图时刻受设备帧率影响。
