#!/bin/bash
# 批量验证新招式弹型组合
cd /home/z/my-project
check() {
  local enemy=$1 pname=$2 shot=$3
  agent-browser open "http://localhost:3000/?boot=battle&e=$enemy" >/dev/null 2>&1
  agent-browser wait 2000 >/dev/null 2>&1
  local inj=$(agent-browser eval "(()=>{const sc=__game.scene; const p=sc.enemies[0].def.patterns.find(x=>x.name==='$pname'); if(!p) return 'NOTFOUND'; sc.nextPattern=p; sc.nextPatternEnemy=sc.enemies[0]; sc.startEnemyTurn(); return sc.pattern?sc.pattern.name:'?';})()" 2>/dev/null | tr -d '"')
  agent-browser wait 3600 >/dev/null 2>&1
  local data=$(agent-browser eval "(()=>{const sc=__game.scene; if(!sc.pattern) return 'ended'; const m={}; sc.bullets.forEach(b=>m[b.type]=(m[b.type]||0)+1); return sc.pattern.name+' | '+JSON.stringify(m);})()" 2>/dev/null | tr -d '"')
  if [ -n "$shot" ]; then agent-browser screenshot "$shot" >/dev/null 2>&1; fi
  echo "[$enemy/$inj] => $data"
}
check elite "弹幕矩阵" scripts/v8_elite_matrix.png
check sigma "灭绝令·齐射墙" scripts/v8_sigma_wall.png
check scp610 "血肉盛宴" scripts/v8_610_feast.png
check scp3199 "恶兆孵化" scripts/v8_3199_hatch.png
check scp1048 "造物军团" scripts/v8_1048_army.png
check flickerer "石像行军" scripts/v8_flicker_march.png
check echo "回声低语" scripts/v8_echo_whisper.png
