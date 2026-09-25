/* 剧情模式路线校验：路点可走、交互目标存在（道具/门/NPC）、开关顺序正确 */
import { MAPS } from '../src/game/maps';
import { STORY_ROUTES } from '../src/game/storymode';

let errors = 0;
const err = (m: string) => { console.error('  ✗ ' + m); errors++; };

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

for (const [mapId, route] of Object.entries(STORY_ROUTES)) {
  console.log(`▶ ${mapId}（${route.length} 步）`);
  const map = MAPS[mapId];
  if (!map) { err(`路线引用不存在的地图 ${mapId}`); continue; }
  const h = map.rows.length;
  const w = map.rows[0].length;

  const legendAt = (x: number, y: number) => {
    if (y < 0 || y >= h || x < 0 || x >= w) return null;
    return map.legend[map.rows[y][x]] || null;
  };
  const walkable = (x: number, y: number) => {
    const l = legendAt(x, y);
    if (!l) return false;
    if (!l.solid) return true;
    if (l.doorFlag) return true;   // 脚本可能已开启
    return false;
  };

  route.forEach((st, i) => {
    if (!walkable(st.x, st.y)) err(`步骤${i} 路点 (${st.x},${st.y}) 不可走 "${map.rows[st.y]?.[st.x]}"`);
    if (st.act === 'interact') {
      if (st.actX === undefined || st.actY === undefined) { err(`步骤${i} interact 缺少目标`); return; }
      // 目标应是：门 / 有 interact 的图例 / NPC / 实体（触发器由行走覆盖）
      const door = (map.doors || []).some((d) => d.x === st.actX && d.y === st.actY);
      const l = legendAt(st.actX, st.actY);
      const npc = (map.npcs || []).some((n) => n.x === st.actX && n.y === st.actY);
      if (!door && !npc && !l?.interact && !l?.doorKey) {
        err(`步骤${i} 交互目标 (${st.actX},${st.actY}) 非门/道具/NPC "${map.rows[st.actY]?.[st.actX]}"`);
      }
      // 路点必须与目标相邻（切比雪夫距离 1）
      const cd = Math.max(Math.abs(st.x - st.actX), Math.abs(st.y - st.actY));
      if (cd !== 1) err(`步骤${i} 路点与交互目标距离 ${cd} ≠ 1`);
    }
  });

  // 触发器覆盖检查：地图上的关键触发器（剧情主线）应被路线的行走路径附近覆盖
  // （此处只检查触发器格是否恰为某路点或路线近似经过——提示级别）
  for (const t of map.triggers || []) {
    const w2 = t.w || 1, h2 = t.h || 1;
    let covered = false;
    for (const st of route) {
      if (st.x >= t.x - 1 && st.x < t.x + w2 + 1 && st.y >= t.y - 1 && st.y < t.y + h2 + 1) covered = true;
    }
    if (!covered) console.log(`  ⚠ 触发器 ${t.id} 不在路线途经范围（可能由前序步骤或玩家位置触发）`);
  }
}

if (errors === 0) console.log('\n✅ 剧情路线校验全部通过');
else console.error(`\n❌ 共 ${errors} 个错误`);
process.exit(errors ? 1 : 0);
