# SCP-5000：绝对排斥

> 一款以 SCP Foundation 世界观为背景的 **Undertale 式网页 RPG**。
> 像素画风 · 弹幕回合战斗 · 多结局叙事 · 全程可饶恕的杀戮抉择。

基于 SCP Foundation 世界观与 [SCP-5000《绝对排斥》（WHY?）](https://scp-wiki.wikidot.com/scp-5000)（原作者 Tanhony，CC BY-SA 3.0）改编创作。

---

## 特性

- **传说之下式战斗**：战斗 / 行动 / 物品 / 仁慈；用「行动」化解敌意、名字变黄后饶恕——或走杀戮之路
- **六大灵魂协议**：红自由 · 黄脉冲 · 蓝跳跃 · 绿格挡 · 紫轨道 · 青静止，敌人会劫持你的 SOUL 强制切换规则
- **完整剧情流程**：序章无护具潜行 → 获得护具 → 三段可玩插叙 → 双结局 + 真相结局（收集全部文档）
- **14+ 种收容物与敌人**：SCP-682 不灭孽蜥、SCP-096 羞涩的人、机动特遣队 Zeta-19、闪烁者雕像、细长人影……全部手绘像素立绘
- **BOSS RUSH 纯挑战模式**：优质同人风格的选 BOSS 界面，逐个收容协议清缴
- **开发者模式**：菜单中输入作弊码开启——无敌 / 任意章节跳转 / 直选怪物战斗 / **游戏倍速**
- **动态世界**：天气系统（雨/雪/灰烬/孢子）、昼夜氛围、环境生物、视野锥潜行、认知过滤隐身
- **Web Audio 配乐引擎**：全程程序化生成 BGM 与音效，无需任何音频资源
- **全平台**：键盘 + 触屏虚拟按键，自适应缩放，F 键全屏

## 快速开始

```bash
# 安装依赖
bun install        # 或 npm install

# 开发模式
bun run dev        # http://localhost:3000

# 生产构建
bun run build && bun run start
```

> 也可以直接下载 [Releases](../../releases) 中的静态网页版压缩包，解压后用任意静态服务器打开（如 `npx serve out`）。

## 操作

| 按键 | 功能 |
|------|------|
| 方向键 / WASD | 移动 · 战斗中移动灵魂 |
| Z / 回车 / 空格 | 互动 · 对话 · 确认 |
| X / Esc | 取消 · 关闭 |
| C / Ctrl | 菜单（状态 / 物品 / 档案 / 系统） |
| 按住 Shift | 认知过滤（潜行）/ 战斗中：排斥冲刺 |
| F | 全屏切换 |
| 鼠标滚轮 | 操作说明页滚动 |

## 技术栈

- **Next.js 16** + React 19 + TypeScript
- **Canvas 2D** 640×480 像素渲染（无游戏引擎依赖，全部手写）
- **Web Audio API** 程序化配乐
- Tailwind CSS 4（页面外壳）

## 项目结构

```
src/game/           游戏核心（纯 TypeScript，无框架依赖）
  core.ts           输入/状态/存档/调色板/文本绘制
  engine.ts         场景栈 · 主循环 · 标题/帮助/结局
  overworld.ts      大地图探索 · 潜行 · 天气 · 实体AI
  battle.ts         回合战斗 · 弹幕模式 · 灵魂协议
  battle_art.ts     战斗立绘（参考 SCP Wiki 经典形象）
  sprites.ts        全部像素贴图（ASCII map 生成）
  maps*.ts          地图数据与图例
  story*.ts         剧情脚本 · 剧情模式（自动游玩）
  interlude.ts      插叙章节（他人视角）
  bossrush.ts       BOSS RUSH 挑战模式
  devmode.ts        开发者模式（作弊码/GUI/倍速）
  weather.ts        天气系统
  audio.ts          Web Audio 配乐引擎
src/app/            Next.js 页面外壳
```

## 存档

进度自动保存在浏览器 `localStorage`（发光终端 = 存档点：全回复 + 存档 + 充满能量）。

## 许可

- 本作品为同人二创，基于 [SCP-5000 by Tanhony](https://scp-wiki.wikidot.com/scp-5000)（CC BY-SA 3.0）
- SCP Foundation 相关概念来自 [SCP Wiki](https://scp-wiki.wikidot.com/) 社区创作
- 游戏代码与美术：CC BY-SA 3.0
