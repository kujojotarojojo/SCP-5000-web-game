/* 剧情路线 BFS 连通性校验：模拟游戏内 bfsPath（图例 solid + NPC 阻挡） */
import { MAPS } from '../src/game/maps';
import { STORY_ROUTES } from '../src/game/storymode';

const TILE = 32;
let errors = 0;
const err = (m: string) => { console.error('  ✗ ' + m); errors++; };

for (const [mapId, route] of Object.entries(STORY_ROUTES)) {
  const map = (MAPS as any)[mapId];
  if (!map) { err(`路线地图 ${mapId} 不存在`); continue; }
  const rows = map.rows as string[];
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));

  const walkable = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || y >= h) return false;
    const row = rows[y];
    if (x >= row.length) return false;
    const l = map.legend[row[x]];
    if (!l) return false;
    if (l.solid) return false;
    // NPC 阻挡（与 canWalk 一致：NPC 格不可走）
    for (const n of map.npcs || []) {
      if (n.hideIf) continue;
      if (n.x === x && n.y === y) return false;
    }
    return true;
  };

  // 逐段 BFS：起点 = 上一路点（或地图出生点不校验），终点 = 当前路点
  let cur: { x: number; y: number } | null = null;
  route.forEach((st, i) => {
    if (!walkable(st.x, st.y)) {
      err(`${mapId} 步骤${i} 路点 (${st.x},${st.y}) 不可走`);
      cur = { x: st.x, y: st.y };
      return;
    }
    if (cur) {
      // BFS
      const prev = new Map<number, number>();
      const seen = new Set<number>();
      const q: number[] = [cur!.y * w + cur!.x];
      seen.add(q[0]);
      const goal = st.y * w + st.x;
      let found = q[0] === goal;
      while (q.length && !found) {
        const c = q.shift()!;
        const cx = c % w, cy = Math.floor(c / w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx, ny = cy + dy;
          const key = ny * w + nx;
          if (seen.has(key) || !walkable(nx, ny)) continue;
          seen.add(key);
          prev.set(key, c);
          q.push(key);
          if (key === goal) { found = true; break; }
        }
      }
      if (!found) err(`${mapId} 步骤${i}: (${cur!.x},${cur!.y}) → (${st.x},${st.y}) BFS 不连通！`);
    }
    cur = { x: st.x, y: st.y };
  });
  console.log(`▶ ${mapId}（${route.length} 步）${errors ? '' : '连通 OK'}`);
}
console.log(errors ? `✗ ${errors} 个连通性问题` : '✅ 全部路线 BFS 连通');
process.exit(errors ? 1 : 0);
