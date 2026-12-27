# 晴海湾 · Qinghai Bay

在落日下掠过跨海大桥，追逐、翻滚，或者和朋友打一场只有两架飞机的空战。

**[下载完整版 ZIP · 单机和局域网联机](https://github.com/1cupwater/qinghai-bay/releases/latest/download/Qinghai-Bay.zip)**　　[下载单机 HTML · 直接试玩](https://github.com/1cupwater/qinghai-bay/releases/latest/download/Qinghai-Bay.html)　　[版本记录](https://github.com/1cupwater/qinghai-bay/releases)

单机只需要电脑、键鼠和支持 WebGL 2 的浏览器。下载 HTML 后直接打开即可。如果下载的是 ZIP，先全部解压，再双击 **晴海湾.html**。首次推荐选择「1V1 狗斗 → 人机单挑」，在机库左下角调到「休闲」，点击「开始单挑」。

![晴海湾游戏内的日落、海湾与加力飞行](docs/flight.jpg)

## 1V1 狗斗

**两架战机，各一条命。** 击落对方立即获胜，自己撞山、撞桥或坠海也会输。本局结束后可再战。

- **人机单挑** 可以离线玩。三档难度，标准和王牌对手会在开局侧向机动。
- **真人联机** 需要两台电脑在同一可信局域网。房主使用 Windows，安装 Node.js 20 或更新版本，在完整版解压目录中双击「晴海湾-双人开房.cmd」。点击「复制邀请」，把访客地址发给朋友。朋友用电脑浏览器打开即可。双方选好战机再点「准备起飞」。房主保留开房窗口，别把地址栏中的房主专用链接发出去。

![游戏里可选人机单挑或真人联机](docs/duel.jpg)

## 怎么飞

| 默认操作 | 键位 |
| --- | --- |
| 转向、俯仰 | 鼠标或方向键 |
| 左右滚转 | 按住 A 或 D |
| 提速、减速 | W、S |
| 加力 | Shift 或 Z |
| 追击、切换目标 | 按住 R、轻按 Q |
| 航炮、导弹 | 左键或 J、右键或 K |
| 干扰弹 | 空格 |
| 暂停、全屏、提示 | Esc、O、H |

还可以玩 8 机自由混战、4 对 4 小队空战、穿越计时，或者去自由飞行里按 V 拍照。画质默认自动调节。飞行中可看左上角帧率。如果加力没反应，在「操控与声音 → 飞行」直接按 Shift 测试输入，或使用屏幕左侧标注的备用键。

[完整飞行手册](PLAY.txt) · [局域网说明](SESSION.md)

## 技术与开发

JavaScript 编写，Three.js 与 WebGL 2 渲染 3D 场景，Canvas 2D 绘制仪表。飞行、AI、碰撞和对战规则由项目实现。局域网使用 Node.js 与 WebSocket 同步。仓库提供下载，真人对战由房主电脑运行。

安装 Node.js 20 或更新版本后，在仓库根目录执行以下命令。

```sh
cd work
npm ci
npm run build
npm test
```

成品位于仓库根目录的 `outputs/`。构建会将模型代码、天空和内置配乐一起打进单个 HTML，单机运行不需要服务器。

[构建与测试](BUILD.md) · [开发交接](HANDOFF.md) · [协作说明](AGENTS.md)
