#!/bin/bash
# 最终Boss「普纽玛之影」修复验证：surviveTurns:5 结束条件 + ACT行动削弱
set -u
AB="agent-browser"
SS=/home/z/my-project/scripts/finalfix
mkdir -p "$SS"

# 1) 打开游戏并注入终局存档（pit 收容室入口，护具/公文箱在手，血量充足）
$AB open http://localhost:3000 >/dev/null
sleep 3
$AB eval "localStorage.setItem('scp5000_ut_save_v2', JSON.stringify({hp:999,maxhp:999,energy:80,sanity:70,atk:6,items:[{id:'food',n:3},{id:'medkit',n:2}],keyItems:['briefcase','amulet'],docs:['doc_manual','doc_evac','doc_o5'],flags:{suited:true,has_case:true},kills:0,spares:3,humanity:65,map:'pit',x:8,y:4,dir:'down',playtime:600,chapter:4})); 'injected'" >/dev/null
$AB reload >/dev/null
sleep 3

# 2) 标题界面选「继续」
$AB press ArrowDown >/dev/null; sleep 0.3
$AB press z >/dev/null; sleep 2

# 3) 向下走进 arrive 触发器（pitArrive 剧本，多段对话），继续走进 finalBattle 触发器
$AB keydown ArrowDown >/dev/null; sleep 1.1; $AB keyup ArrowDown >/dev/null
sleep 1
# pitArrive 对话约 6 段
for i in $(seq 1 8); do $AB press z >/dev/null; sleep 0.45; done
sleep 1
# 再向下进入 fbattle 触发区（y8）
$AB keydown ArrowDown >/dev/null; sleep 0.5; $AB keyup ArrowDown >/dev/null
sleep 1
# finalBattle 前置对话约 6 段（含战斗介绍）
for i in $(seq 1 9); do $AB press z >/dev/null; sleep 0.5; done
sleep 1.5
$AB screenshot "$SS/01_battle_menu.png" >/dev/null
echo "[1] battle menu shot"

# 4) 五个回合：每回 ACT→回忆温暖(mood+2)→确认文本→挨过弹幕（~8.5s）
for turn in 1 2 3 4 5; do
  # 选单：右移到「行动」
  $AB press ArrowRight >/dev/null; sleep 0.25
  $AB press z >/dev/null; sleep 0.35
  # ACT 列表：下移两次到「回忆温暖」（呐喊/质问/回忆温暖/坚持到底）
  $AB press ArrowDown >/dev/null; sleep 0.2
  $AB press ArrowDown >/dev/null; sleep 0.2
  $AB press z >/dev/null; sleep 0.6
  $AB screenshot "$SS/turn${turn}_act.png" >/dev/null
  $AB press z >/dev/null; sleep 0.5
  # 敌方回合弹幕：等待图案结束（最长 8.5s + 缓冲）
  sleep 9.6
  $AB screenshot "$SS/turn${turn}_end.png" >/dev/null
  echo "[turn $turn] done"
  sleep 0.4
done

# 5) 第5回合结束后应出现「它退开了。你活了下来——这就是胜利。」
sleep 1
$AB screenshot "$SS/02_survive_result.png" >/dev/null
$AB press z >/dev/null; sleep 1.5
# 战后剧本对话（普纽玛之影结语若干段）
for i in $(seq 1 6); do $AB press z >/dev/null; sleep 0.45; done
sleep 1
$AB screenshot "$SS/03_after_battle.png" >/dev/null
echo "[6] after battle shot"

# 6) 控制台错误检查
$AB errors
