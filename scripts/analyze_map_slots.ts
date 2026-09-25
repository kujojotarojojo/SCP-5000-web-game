/** 分析目标地图：空闲字符 + 候选安全落点（非固体格） */
import { MAPS } from '../src/game/maps';

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['wild_road'];
for (const t of targets) {
  const mp: any = (MAPS as any)[t];
  if (!mp) { console.log(`!! ${t} 未找到`); continue; }
  console.log(`\n=== ${t} (${mp.rows.length}行 × ${mp.rows[0]?.length ?? 0}列) ===`);
  const used = new Set<string>();
  for (const r of mp.rows) for (const c of r) used.add(c);
  const freeChars = ['&', '%', '+', '=', '~', '^', '>', '<', '/', 'N', 'Q', 'V', 'K', 'D', 'U', 'B', 'I', 'H', 'R', 'O'].filter((c) => !used.has(c) && !(c in mp.legend));
  console.log('空闲字符:', freeChars.join(' '));
  const walk = new Set<string>();
  for (const [ch, l] of Object.entries(mp.legend) as [string, any][]) {
    if (!l.solid && !l.interact && !l.doorFlag && !l.doorKey) walk.add(ch);
  }
  console.log('网格 (·=可走, 其他=图例字符):');
  mp.rows.forEach((r: string, y: number) => {
    let line = '';
    for (let x = 0; x < r.length; x++) line += walk.has(r[x]) ? '·' : r[x];
    console.log(String(y).padStart(2) + ' ' + line);
  });
  // NPC / 实体 / 触发 / 门坐标
  if (mp.npcs) console.log('NPC:', mp.npcs.map((n: any) => `${n.id}@${n.x},${n.y}`).join(' '));
  if (mp.entities) console.log('ENT:', mp.entities.map((e: any) => `${e.id}@${e.x},${e.y}${e.waypoints ? '+wp' + JSON.stringify(e.waypoints) : ''}`).join(' '));
  if (mp.triggers) console.log('TRG:', mp.triggers.map((g: any) => `${g.id}@${g.x},${g.y}${g.w || 1}x${g.h || 1}`).join(' '));
  if (mp.doors) console.log('DOR:', mp.doors.map((d: any) => `${d.to}@${d.x},${d.y}`).join(' '));
}
