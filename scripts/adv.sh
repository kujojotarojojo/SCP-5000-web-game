#!/bin/bash
# 推进游戏对话直到自由状态（跳过章节卡/插叙卡自动等待）
for i in $(seq 1 "${1:-60}"); do
  ST=$(agent-browser eval "
(() => {
  const s = __game.scene;
  if (!s) return 'none';
  const n = s.constructor.name;
  if (n === 'ChapterCard' || n === 'InterludeCard') return 'card';
  if (s.choice && s.choice.active) return 'choice';
  if (s.dialog && s.dialog.active) return 'busy';
  if (s.script) return 'nodialog';
  return 'free';
})()" 2>/dev/null | tr -d '"')
  if [ "$ST" = "free" ]; then echo "FREE($i)"; exit 0; fi
  if [ "$ST" = "choice" ]; then echo "CHOICE"; exit 2; fi
  if [ "$ST" = "nodialog" ] || [ "$ST" = "card" ]; then sleep 0.4; else agent-browser press z >/dev/null 2>&1; sleep 0.25; fi
done
echo "TIMEOUT"
