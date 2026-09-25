#!/usr/bin/env python3
# 重写 storyWalk 的寻路段（行 440-506 附近）为 BFS 平滑跟随
import io

path = '/home/z/my-project/src/game/overworld.ts'
with io.open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 边界：行440（索引439）= "    // 寻路：主轴..." 到 行506（索引505，"}" 函数结尾）
# 确认边界
assert '寻路：主轴' in lines[439], lines[439]
assert lines[505].strip() == '}', repr(lines[505])

new_block = '''    /* ---- BFS 寻路：直线可达直接走；受阻则计算网格路径 ---- */
    const curTx = Math.round((this.px - TILE / 2) / TILE);
    const curTy = Math.round((this.py - TILE + 8) / TILE);
    const goalKey = step.x + ',' + step.y;
    if (this.storyGoalKey !== goalKey || !this.storyPath) {
      this.storyGoalKey = goalKey;
      this.storyPath = this.bfsPath(curTx, curTy, step.x, step.y);
      this.storyPathIdx = 0;
    }
    // 当前跟随目标：路径节点或路点本身
    let tgtX = tx, tgtY = ty;
    if (this.storyPath && this.storyPathIdx < this.storyPath.length) {
      tgtX = this.storyPath[this.storyPathIdx].x;
      tgtY = this.storyPath[this.storyPathIdx].y;
    }
    ddx = tgtX - this.px; ddy = tgtY - this.py;
    d = Math.hypot(ddx, ddy);
    if (d < 2.5) {
      // 到达一个路径节点 → 前进到下一个（下一帧继续，避免帧内跳变）
      if (this.storyPath && this.storyPathIdx < this.storyPath.length) {
        this.storyPathIdx++;
      }
      return;
    }

    // 直角转弯小停顿（拟人节奏：急转前先顿半步）
    if (this.storyPauseT > 0) { this.storyPauseT -= dt; return; }

    const spd = 96;
    const vx = ddx / d, vy = ddy / d;
    // 面向（滞回 0.08s 防抖；横竖转换且在移动中 → 停 0.12s 再转）
    let wantDir = this.dir;
    if (Math.abs(vx) > Math.abs(vy) * 1.2) wantDir = vx > 0 ? 'right' : 'left';
    else if (Math.abs(vy) > Math.abs(vx) * 1.2) wantDir = vy > 0 ? 'down' : 'up';
    if (wantDir !== this.storyWantDir) {
      const horizNow = this.storyWantDir === 'left' || this.storyWantDir === 'right';
      const horizWant = wantDir === 'left' || wantDir === 'right';
      if (horizNow !== horizWant && this.moving) this.storyPauseT = 0.12;
      this.storyWantDir = wantDir;
      this.storyDirT = 0;
    } else {
      this.storyDirT += dt;
    }
    if (this.storyDirT > 0.08) this.dir = wantDir;

    // 平滑移动（缓入缓出：接近目标时减速）
    const ease = clamp(d / 18, 0.35, 1);
    const mv = Math.min(spd * ease * dt, d);
    this.px += vx * mv;
    this.py += vy * mv;
    this.moving = true;
    this.animT += dt * 6.5;
    this.stepT += dt;
    if (this.stepT > 0.26) {
      this.stepT = 0;
      this.onStep();
    }
  }

  /** BFS 网格寻路（返回像素坐标路径，不含起点；不可达返回 null） */
  private bfsPath(sx: number, sy: number, gx: number, gy: number): { x: number; y: number }[] | null {
    const rows = this.map.rows.length;
    const cols = Math.max(...this.map.rows.map((r) => r.length));
    if (gx < 0 || gy < 0 || gy >= rows || gx >= cols) return null;
    if (sx === gx && sy === gy) return [];
    const ok = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || ty >= rows) return false;
      const row = this.map.rows[ty];
      if (tx >= row.length) return false;
      const l = this.map.legend[row[tx]];
      if (l && l.solid) return false;
      // 像素级校验（涵盖 NPC/实体碰撞盒）
      return this.canWalk(tx * TILE + TILE / 2, ty * TILE + TILE - 8);
    };
    if (!ok(gx, gy)) return null;
    const start = sy * cols + sx, goal = gy * cols + gx;
    const prev = new Map<number, number>();
    const seen = new Set<number>([start]);
    const q: number[] = [start];
    let found = false;
    while (q.length) {
      const cur = q.shift()!;
      if (cur === goal) { found = true; break; }
      const cx = cur % cols, cy = Math.floor(cur / cols);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [ddx, ddy] of dirs) {
        const nx = cx + ddx, ny = cy + ddy;
        const key = ny * cols + nx;
        if (seen.has(key) || !ok(nx, ny)) continue;
        seen.add(key);
        prev.set(key, cur);
        q.push(key);
      }
    }
    if (!found) return null;
    const path: { x: number; y: number }[] = [];
    let cur = goal;
    while (cur !== start) {
      const cx = cur % cols, cy = Math.floor(cur / cols);
      path.push({ x: cx * TILE + TILE / 2, y: cy * TILE + TILE - 8 });
      const p = prev.get(cur);
      if (p === undefined) return null;
      cur = p;
    }
    path.reverse();
    return path;
  }
'''

lines[439:506] = [new_block]
with io.open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)
print('storyWalk rewritten OK')
