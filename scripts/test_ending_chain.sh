#!/bin/bash
# 终局全链路验证：战后走向579坑 → 终极抉择(跳下去) → 结局A
set -u
AB="agent-browser"
SS=/home/z/my-project/scripts/finalfix
mkdir -p "$SS"

# 当前应处于战后 overworld（pit 地图，at_pit 已置位，final_done 已置位）
# 1) 向下走到坑沿（O 在 y10），按 Z 触发 pitChoice
$AB keydown ArrowDown >/dev/null; sleep 1.4; $AB keyup ArrowDown >/dev/null
sleep 0.6
$AB press z >/dev/null; sleep 1.2
# pitChoice 前置对话 2-3 段
for i in $(seq 1 5); do $AB press z >/dev/null; sleep 0.5; done
sleep 0.6
$AB screenshot "$SS/10_final_choice.png" >/dev/null
echo "[choice] shot"

# 2) 抉择菜单：默认第一项「迈出第一步。带着公文箱，跳下去」→ 按 Z
$AB press z >/dev/null; sleep 1
# 结局A 前最后独白约 5 段
for i in $(seq 1 7); do $AB press z >/dev/null; sleep 0.6; done
sleep 2
$AB screenshot "$SS/11_ending_a.png" >/dev/null
echo "[endingA] shot"

# 3) 等制作名单/结算页
sleep 4
$AB press z >/dev/null; sleep 1
for i in $(seq 1 4); do $AB press z >/dev/null; sleep 0.8; done
sleep 2
$AB screenshot "$SS/12_ending_page.png" >/dev/null
echo "[page] shot"

# 4) localStorage 徽记检查（通关后写入 meta）
$AB eval "localStorage.getItem('scp5000_ut_meta_v2')" >/dev/null
$AB errors
