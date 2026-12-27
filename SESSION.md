# 晴海湾 · 局域网多人联机与会话协议

## 开房

运行构建生成的「晴海湾-双人开房.cmd」（窗口标题已更新为「晴海湾 - 多人联机房间（1V1 / 混战 / 4V4 小队）」，保留原文件名兼容旧脚本）。房间服务只读取同目录下的游戏 HTML。它从可用的私有 IPv4 地址中优先选择 WLAN，避开常见虚拟网卡，然后分配空闲端口和随机邀请路径。命令窗口保持开启，关闭后服务退出。房主和朋友使用不同入口，邀请按钮只复制访客地址。重开服务会生成新地址。

当前模式采用局域网 HTTP 和 WebSocket，没有公网中继、账号登录、加密传输或跨局存档服务。仅用于可信内网。不要转发房主地址或对外映射端口。浏览器设置和选曲按来源保存，地址或端口变化时可能需要重新设置。单机离线打开 HTML 时不启动监听，并自动隐藏 / 禁用联机入口。

## 房间规则

房间支持三种联机模式：
- **`duel`（1V1 狗斗）**：固定 2 席，标准难度，双方各一条命。首次击落或坠毁后立即结束，另一方获胜。
- **`solo`（多人混战）**：最多 8 席，空位由 AI 补齐，率先拿到 10 次击落获胜。
- **`team`（小队空战）**：默认 4v4（8 席），玩家可自由选择蓝队 / 红队或点击自动选队（加入人数较少一方）；房主可分别调整蓝 / 红两队人数上限（各 1~7 人，总人数 ≤ 8，支持非对称如 2v3），空位由 AI 补齐。

房主缩减人数上限或切回 `duel` 时，服务端会优先调整或断开超额非房主玩家；超出房间上限的新连接以 WebSocket 状态码 `4003` 关闭。每次连接按房主凭据或访客身份分配席位。所有在场玩家选机并准备后倒数 3 秒开局。房主改动模式、人数上限或无限航炮规则会取消准备状态。断线或离开会回到大厅，原房间窗口仍在运行时可重新加入。按 Esc 或切换窗口会暂停对局，由发起者继续。联机关闭定格和天气切换。

## 本机运行

在 work 下安装依赖后执行 `node sessiontest.cjs`。也可将下面的示例另存为 work/example.mjs，执行 `node example.mjs`。无需浏览器和服务器。

```js
import { FlightSession, inputFrame } from './session.js'

const match = new FlightSession({
  mode: 'duel', capacity: 2, planes: [0, 2], level: 1, seed: 407
})
for (let seq = 1; seq <= 100; ++seq) {
  match.submit(0, inputFrame(seq, {follow: true, fire: true}))
  match.submit(1, inputFrame(seq, {x: -0.3, shift: true}))
  match.advance(0.05)
}
const view = match.snapshot(1)
console.log(view.tick, view.self.ack, view.units.map(u => u.pos))
```

## 对局和输入

- `session.js` 是会话入口。`main.js` 也通过它提交离线键鼠操作。`sim.js` 推进飞行、锁定、武器、损伤、复活和比分。`airspace.js` 提供地图、云区和建筑布局，无需 WebGL 就能判断遮挡。
- `mode` 用 `solo` 表示混战，`team` 表示小队。默认 8 个席位，小队模式支持通过 `teamSizes` 传入 `[blueCap, redCap]`（各 ≥ 1 且之和 ≤ 8）。单命狗斗使用 `duel`，固定 2 架战机。`planes` 只有一个元素时对手为 AI，多个元素时按席位对应玩家机型（0、1、2 对应白羽、赤隼、苍鲸），余位由 AI 补齐。`free` 和 `race` 保留单人模式。
- `inputFrame(seq, keys)` 返回带版本号 `v` 的输入。`seq` 为每席位独立递增的非负安全整数。`x`、`y` 范围为负一到正一。`w`、`s`、`shift`、`a`、`d`、`left`、`right`、`up`、`down`、`follow`、`fire`、`missile` 是持续操作，`q`、`flare`、`reset`、`tapFire`、`tapMissile`、`salvo`（4AAM 齐射）是一次性操作。
- `submit(seat, frame)` 返回是否接收。仅接受规定字段，丢弃旧序号、重复帧或错误版本。最新操作覆盖持续按键，同一模拟步内的同类单次操作合并一次。没有新输入满 25 步自动松键。`clear(seat)` 可立即清空操作。
- `step()` 推进 10 毫秒。`advance(seconds)` 用累计时间推进若干步，每次最多计入 250 毫秒。由主机计时，不采用客户端提供的时长。
- `snapshot(seat)` 返回可序列化的独立对象。`tick` 为模拟步号，`time` 是局内秒数。顶层含 `teamSizes`；`units` 每项含 `highG`、`salvoCD` 等实时状态，`shots`、`feed` 分别为在途弹药和最近击落记录。`self` 只含指定席位的仪表、目标、弹药冷却、统计及已处理序号 `ack`。`winner` 是胜方编号，未结束时为 `null`，0 也可以是胜者。

## 对局同步

`server.js` 每 10 毫秒推进一步，在本机计算伤害、能量、击落与重生，约每 32 毫秒广播快照和当段特效。房间信令新增：房主可发送 `mode`（`'duel' | 'solo' | 'team'`）与 `teamSizes`（`{ blue, red }`），玩家可发送 `side`（`0` / `1` / `'auto'`）选队；服务端 `room` 广播包含 `mode`、`level`、`capacity`、`teamSizes`、`teams`、`ready`、`planes`、`present`、`unlimited`、`reason`。`lan.js` 在两帧之间插值，以自己为本地 0 号机，映射其他玩家、在途弹药和目标 ID。坐标、得分和生命值来自主机。无限航炮关闭过热，保留正常射速和导弹装填。开启时全场生命上限增加 50%。

## 测试

`node multimode.test.cjs`（已纳入 `npm test`）验证 3 人 + 5 AI 混战、自由 / 自动选队、2v3 非对称名额、缩减上限自动重平衡及 `duel` 第 3 人 `4003` 拒连。`node lantest.cjs` 运行 1V1 回环测试，两个独立浏览器页面验证房间、规则、操作和断线。单机及多席位的模拟测试可用 `npm test` 运行。尚未在两台实体电脑上验证宿舍无线网络、设备隔离和跨机时延。
