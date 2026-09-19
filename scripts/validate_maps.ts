/* 地图数据校验脚本：行宽 / 图例 / 门 / 实体坐标 */
import { MAPS } from '../src/game/maps';
import { SCRIPTS } from '../src/game/scripts';
import { ENEMIES } from '../src/game/enemies';
import { DOCS } from '../src/game/story';

let errors = 0;
const err = (m: string) => { console.error('  ✗ ' + m); errors++; };

for (const map of Object.values(MAPS)) {
  console.log(`▶ ${map.id} (${map.name})`);
  const h = map.rows.length;
  const w = map.rows[0].length;

  // 1. 行宽一致
  map.rows.forEach((r, i) => {
    if (r.length !== w) err(`行 ${i} 宽度 ${r.length} ≠ ${w}`);
  });

  // 2. 图例覆盖
  const chars = new Set<string>();
  map.rows.forEach((r) => Array.from(r).forEach((c) => chars.add(c)));
  for (const c of chars) {
    if (!map.legend[c]) err(`未定义图例字符 "${c}"`);
  }
  for (const [c, e] of Object.entries(map.legend)) {
    if (!chars.has(c) && !['S', 'C', 'K', 'Q', 'A', 'D'].includes(c)) {
      // 仅为提示
    }
  }

  // 3. 边界必须是实心
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const c = map.rows[y][x];
      const l = map.legend[c];
      if (!l?.solid) err(`边界 (${x},${y}) 字符 "${c}" 不是实心`);
    }
  }
  for (let y = 0; y < h; y++) {
    for (const x of [0, w - 1]) {
      const c = map.rows[y][x];
      const l = map.legend[c];
      if (!l?.solid) err(`边界 (${x},${y}) 字符 "${c}" 不是实心`);
    }
  }

  // 4. 门：必须在实心格上；目标地图存在；目标点可走
  for (const d of map.doors || []) {
    const c = map.rows[d.y]?.[d.x];
    if (c === undefined) { err(`门 (${d.x},${d.y}) 越界`); continue; }
    const l = map.legend[c];
    if (!l?.solid) err(`门 (${d.x},${d.y}) 在非实心格 "${c}" 上`);
    const to = MAPS[d.to];
    if (!to) { err(`门指向不存在的地图 ${d.to}`); continue; }
    const tc = to.rows[d.ty]?.[d.tx];
    if (tc === undefined) { err(`门目标 (${d.tx},${d.ty}) 在 ${d.to} 越界`); continue; }
    const tl = to.legend[tc];
    if (tl?.solid && !tl.doorFlag && !tl.doorKey) err(`门目标 (${d.tx},${d.ty}) 在 ${d.to} 是实心 "${tc}"`);
  }

  // 5. 实体/NPC/触发器：坐标合法 & 在可走格
  const walkable = (x: number, y: number) => {
    const c = map.rows[y]?.[x];
    if (c === undefined) return false;
    const l = map.legend[c];
    return !l?.solid;
  };
  for (const n of map.npcs || []) {
    if (!walkable(n.x, n.y)) err(`NPC ${n.id} (${n.x},${n.y}) 不可走`);
  }
  for (const e of map.entities || []) {
    if (!walkable(e.x, e.y)) err(`实体 ${e.id} (${e.x},${e.y}) 不可走`);
    for (const wp of e.waypoints || []) if (!walkable(wp.x, wp.y)) err(`实体 ${e.id} 路径点 (${wp.x},${wp.y}) 不可走`);
    if (e.battle) for (const b of e.battle.split(',')) if (!ENEMIES[b.trim()]) err(`实体 ${e.id} 引用未知敌人 ${b}`);
  }
  for (const t of map.triggers || []) {
    let ok = false;
    for (let dy = 0; dy < (t.h || 1); dy++) {
      for (let dx = 0; dx < (t.w || 1); dx++) {
        if (walkable(t.x + dx, t.y + dy)) ok = true;
      }
    }
    if (!ok) err(`触发器 ${t.id} 区域内无可走格`);
    if (t.script && !SCRIPTS[t.script]) err(`触发器 ${t.id} 引用未知剧本 ${t.script}`);
  }
  if (map.onEnter && !SCRIPTS[map.onEnter]) err(`onEnter 引用未知剧本 ${map.onEnter}`);

  // 6. 交互令牌检查
  for (const [c, l] of Object.entries(map.legend)) {
    if (!l.interact) continue;
    if (l.interact.startsWith('doc:')) {
      const id = l.interact.slice(4);
      if (!DOCS[id]) err(`图例 ${c} 引用未知档案 ${id}`);
    } else if (l.interact.startsWith('script:')) {
      const id = l.interact.slice(7);
      if (!SCRIPTS[id]) err(`图例 ${c} 引用未知剧本 ${id}`);
    } else if (l.interact.startsWith('item:') || l.interact.startsWith('key:') || l.interact.startsWith('upgrade:')) {
      // 物品在 story.ts ITEMS 校验（避免循环引入，略）
    } else if (['save', 'charge', 'heal'].includes(l.interact) || l.interact.startsWith('note:')) {
      // OK
    } else {
      err(`图例 ${c} 未知交互令牌 ${l.interact}`);
    }
  }

  console.log(`  尺寸 ${w}×${h}，门 ${map.doors?.length || 0}，实体 ${map.entities?.length || 0}，NPC ${map.npcs?.length || 0}，触发器 ${map.triggers?.length || 0}`);
}

// 剧本中的引用检查
console.log('▶ 剧本完整性');
for (const [id, steps] of Object.entries(SCRIPTS)) {
  const walk = (arr: any[], path: string) => {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (s.t === 'if') {
        walk(s.then || [], `${path}[${i}].then`);
        walk(s.else || [], `${path}[${i}].else`);
      }
      if (s.t === 'battle') {
        for (const e of s.enemies) if (!ENEMIES[e]) err(`剧本 ${id} ${path}[${i}] 引用未知敌人 ${e}`);
      }
      if (s.t === 'doc' && !DOCS[s.id]) err(`剧本 ${id} 引用未知档案 ${s.id}`);
      if (s.t === 'call' && !SCRIPTS[s.id]) err(`剧本 ${id} 引用未知剧本 ${s.id}`);
    }
  };
  walk(steps, '');
}

console.log(errors === 0 ? '\n✅ 全部校验通过' : `\n❌ 共 ${errors} 个错误`);
process.exit(errors === 0 ? 0 : 1);
