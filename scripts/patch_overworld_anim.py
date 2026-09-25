#!/usr/bin/env python3
# overworld.ts 动画与细节增强补丁：
# 1) 道具动画帧 2) Wilson 走路弹跳 3) NPC 说话/环顾动画
# 4) 确定性地面贴纸装饰 5) cityWall 窗灯 6) 环境生物（乌鸦/风滚草）
import io

P = '/home/z/my-project/src/game/overworld.ts'
src = io.open(P, encoding='utf-8').read()

def rep(old, new, cnt=1):
    global src
    assert old in src, 'NOT FOUND: ' + old[:60]
    assert src.count(old) == cnt, 'COUNT!=%d: %s' % (cnt, old[:60])
    src = src.replace(old, new, cnt)

# ---------- 1. 字段：环境生物 ----------
rep("  ambMotes: { x: number; y: number; vx: number; vy: number; ph: number }[] = [];",
    """  ambMotes: { x: number; y: number; vx: number; vy: number; ph: number }[] = [];
  /* 环境生物（0乌鸦 1风滚草）—— 让世界活起来 */
  ambLife: { kind: number; x: number; y: number; vx: number; vy: number; ph: number; life: number }[] = [];""")

# ---------- 2. loadMap：生成环境生物 ----------
rep("""      });
    }
    if (!silent) autoSave();""",
    """      });
    }
    // 环境生物：室外地图生成（荒漠=风滚草+乌鸦；其它室外=乌鸦）
    this.ambLife = [];
    if (!indoor) {
      const desert = /desert|wild/.test(this.mapId);
      const n = desert ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const crow = desert ? i < 2 : true;
        this.ambLife.push({
          kind: crow ? 0 : 1,
          x: rng() * mw, y: crow ? rng() * mh * 0.7 + 30 : rng() * mh,
          vx: crow ? 34 + rng() * 26 : (rng() < 0.5 ? -1 : 1) * (26 + rng() * 20),
          vy: crow ? (rng() - 0.5) * 8 : 0,
          ph: rng() * 7,
          life: 4 + rng() * 6,
        });
      }
    }
    if (!silent) autoSave();""")

# ---------- 3. update：更新环境生物 ----------
rep("""    // 实体更新
    this.updateEntities(dt);""",
    """    // 实体更新
    this.updateEntities(dt);
    // 环境生物
    this.updateAmbLife(dt);""")

# ---------- 4. 地形层后：确定性贴纸装饰 ----------
rep("""    // 墙体投影（下方是地板的实体墙投下软阴影）
    const shImg = shadowImg();""",
    """    // ---- 确定性贴纸装饰（按格子哈希撒细节，免地图数据） ----
    this.drawDecals(g, t0x, t0y, t1x, t1y);

    // 墙体投影（下方是地板的实体墙投下软阴影）
    const shImg = shadowImg();""")

# ---------- 5. 道具动画帧 ----------
rep("""        if (propKey && SPR[propKey]) {
          const key = propKey;""",
    """        if (propKey && SPR[propKey]) {
          let key = propKey;
          // 动画道具：存在 _1 帧则自动切换（p_lamp → p_lamp_0/1；p_fire_0 → p_fire_0/1）
          if (SPR[key + '_1']) key += '_' + (Math.floor(this.time * 3.2) % 2);
          else if (key.endsWith('_0') && SPR[key.slice(0, -2) + '_1']) {
            key = key.slice(0, -2) + '_' + (Math.floor(this.time * 3.2) % 2);
          }""")

# ---------- 6. NPC 说话/环顾动画 ----------
rep("""    for (const n of this.map.npcs || []) {
      if (n.hideIf && G.flags[n.hideIf]) continue;
      if (n.showIf && !G.flags[n.showIf]) continue;
      const dx = n.x * TILE + TILE / 2, dy = n.y * TILE + TILE;
      const bob = Math.sin(this.time * 2 + n.x) * 1.5;
      draws.push({
        y: dy,
        fn: () => {
          drawShadow(g, dx, dy - 2);
          drawSprite(g, n.sprite, dx, dy + bob);
        },
      });
    }""",
    """    for (const n of this.map.npcs || []) {
      if (n.hideIf && G.flags[n.hideIf]) continue;
      if (n.showIf && !G.flags[n.showIf]) continue;
      const dx = n.x * TILE + TILE / 2, dy = n.y * TILE + TILE;
      // 说话时加快弹跳；平时缓慢呼吸 + 随机环顾（左右转身）
      const talking = this.dialog.active && this.dialog.who === n.name;
      const bob = talking
        ? Math.sin(this.time * 11 + n.x) * 1.8
        : Math.sin(this.time * 2 + n.x) * 1.5;
      const lookSeed = Math.floor(this.time * 0.35 + n.x * 3.1);
      const lookAround = !talking && (lookSeed % 7 === 0);
      const flip = lookAround && (Math.floor(lookSeed / 7) % 2 === 0);
      draws.push({
        y: dy,
        fn: () => {
          drawShadow(g, dx, dy - 2);
          drawSprite(g, n.sprite, dx, dy + bob, 1, flip);
          if (talking) {
            // 对话气泡点点
            const a = 0.5 + Math.sin(this.time * 6) * 0.3;
            g.globalAlpha = a;
            g.fillStyle = PAL.ui;
            for (let b = 0; b < 3; b++) {
              g.fillRect(dx + 6 + b * 4, dy - 46 - Math.sin(this.time * 4 + b) * 2, 2, 2);
            }
            g.globalAlpha = 1;
          }
        },
      });
    }""")

# ---------- 7. Wilson 走路弹跳 ----------
rep("""    const pframe = this.moving ? (Math.floor(this.animT) % 2) : 0;
    const prefix = G.flags.suited ? 'wilson' : 'wilsonciv';
    const pkey = `${prefix}_${this.dir}_${pframe}`;
    const alpha = this.filtering ? 0.45 : 1;
    const idleBob = this.moving ? 0 : Math.sin(this.time * 2.2) * 0.8;""",
    """    const pframe = this.moving ? (Math.floor(this.animT) % 2) : 0;
    const prefix = G.flags.suited ? 'wilson' : 'wilsonciv';
    const pkey = `${prefix}_${this.dir}_${pframe}`;
    const alpha = this.filtering ? 0.45 : 1;
    // 行走弹跳（与步频同相）+ 站立呼吸
    const idleBob = this.moving
      ? -Math.abs(Math.sin(this.time * 9.5)) * 1.5
      : Math.sin(this.time * 2.2) * 0.8;""")

# ---------- 8. 追加方法：updateAmbLife / drawAmbLife / drawDecals ----------
rep("""  /* ================= 相机 ================= */""",
    """  /* ================= 环境生物（乌鸦/风滚草） ================= */

  private updateAmbLife(dt: number) {
    const mw = this.map.rows[0].length * TILE + 80;
    const mh = this.map.rows.length * TILE;
    for (const a of this.ambLife) {
      a.ph += dt;
      a.life -= dt;
      if (a.kind === 0) {
        // 乌鸦：直线飞 + 正弦起伏；出界重生
        a.x += a.vx * dt;
        a.y += Math.sin(a.ph * 2.2) * 12 * dt;
        if (a.x < -60 || a.x > mw || a.life <= 0) {
          a.x = a.vx > 0 ? -40 : mw - 20;
          a.y = 40 + rng() * (mh * 0.6);
          a.vx = (a.vx > 0 ? 1 : -1) * (34 + rng() * 26);
          a.life = 8 + rng() * 8;
        }
      } else {
        // 风滚草：滚动 + 弹跳，撞墙反弹
        a.x += a.vx * dt;
        const bounce = Math.abs(Math.sin(a.ph * 5)) * 4;
        a.y += Math.sin(a.ph * 5) * 10 * dt;
        if (this.solidAt(Math.floor((a.x + Math.sign(a.vx) * 10) / TILE), Math.floor(a.y / TILE))) {
          a.vx = -a.vx;
          a.life = Math.min(a.life, 1.2);
        }
        void bounce;
        if (a.x < -40 || a.x > mw || a.life <= 0) {
          a.x = a.vx > 0 ? -30 : mw - 10;
          a.y = 60 + rng() * (mh - 120);
          a.vx = (a.vx > 0 ? 1 : -1) * (26 + rng() * 20);
          a.life = 9 + rng() * 9;
        }
      }
    }
  }

  private drawAmbLife(g: CanvasRenderingContext2D, draws: { y: number; fn: () => void }[]) {
    for (const a of this.ambLife) {
      const dx = a.x, dy = a.y;
      if (a.kind === 0) {
        const frame = Math.floor(a.ph * 6) % 2;
        draws.push({
          y: dy - 10,
          fn: () => {
            g.globalAlpha = 0.28;
            drawShadow(g, dx, dy + 26, 5);
            g.globalAlpha = 1;
            drawSprite(g, 'p_crow_' + frame, dx, dy, 0.92, a.vx < 0);
          },
        });
      } else {
        const frame = Math.floor(a.ph * 9) % 2;
        const rot = Math.floor(a.ph * 9) % 4;
        draws.push({
          y: dy,
          fn: () => {
            drawShadow(g, dx, dy, 6);
            drawSprite(g, 'p_tumble_' + frame, dx, dy, 0.95, rot >= 2);
          },
        });
      }
    }
  }

  /* ================= 确定性贴纸装饰 ================= */

  /** 稳定哈希（同格子每帧结果一致） */
  private tileHash(tx: number, ty: number, salt: number): number {
    let h = (tx * 374761393 + ty * 668265263 + salt * 1274126177) | 0;
    h = (h ^ (h >> 13)) * 1103515245 | 0;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  private drawDecals(g: CanvasRenderingContext2D, t0x: number, t0y: number, t1x: number, t1y: number) {
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        if (ty < 0 || ty >= this.map.rows.length) continue;
        const row = this.map.rows[ty];
        if (tx < 0 || tx >= row.length) continue;
        const ch = row[tx];
        const l = this.map.legend[ch];
        if (!l) continue;
        const px = tx * TILE, py = ty * TILE;
        const h1 = this.tileHash(tx, ty, 1);

        // ── 城市墙：窗格（部分亮灯） ──
        if (l.tile === 'cityWall' && l.solid) {
          if (h1 < 0.55) {
            const lit = this.tileHash(tx, ty, 2) < 0.18;
            const wxf = px + 6 + Math.floor(this.tileHash(tx, ty, 3) * 3) * 8;
            const wyf = py + 6;
            g.fillStyle = lit ? 'rgba(216,164,58,0.75)' : '#0d1116';
            g.fillRect(wxf, wyf, 5, 7);
            g.fillStyle = lit ? 'rgba(240,207,122,0.5)' : '#141a20';
            g.fillRect(wxf + 1, wyf + 1, 3, 2);
            if (h1 < 0.28) {
              g.fillStyle = lit ? 'rgba(216,164,58,0.75)' : '#0d1116';
              g.fillRect(wxf + 10, wyf, 5, 7);
            }
          }
          continue;
        }
        // 其它实体墙不撒贴纸
        if (l.solid || l.prop) continue;

        // ── 地面贴纸（按地形类型撒不同细节） ──
        const t = l.tile || '';
        if (t === 'grass' || t === 'grassTall') {
          if (h1 < 0.1) {                       // 小石子
            g.fillStyle = '#5a5f58';
            g.fillRect(px + 8 + Math.floor(h1 * 160) % 16, py + 10 + Math.floor(h1 * 700) % 14, 2, 2);
            g.fillStyle = '#6e746a';
            g.fillRect(px + 9 + Math.floor(h1 * 160) % 16, py + 9 + Math.floor(h1 * 700) % 14, 1, 1);
          } else if (h1 > 0.94) {               // 蘑菇点
            g.fillStyle = '#8a7a5a';
            g.fillRect(px + 12, py + 18, 2, 2);
            g.fillStyle = '#a89878';
            g.fillRect(px + 12, py + 17, 2, 1);
          }
        } else if (t === 'sand' || t === 'dirt') {
          if (h1 < 0.14) {                      // 沙砾/骨片
            g.fillStyle = '#6a5f4a';
            g.fillRect(px + 6 + Math.floor(h1 * 300) % 20, py + 8 + Math.floor(h1 * 900) % 16, 2, 1);
            g.fillStyle = '#7d7258';
            g.fillRect(px + 8 + Math.floor(h1 * 300) % 18, py + 12 + Math.floor(h1 * 900) % 12, 1, 1);
          } else if (h1 > 0.965) {              // 裂纹
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.fillRect(px + 8, py + 12, 10, 1);
            g.fillRect(px + 17, py + 13, 1, 6);
            g.fillRect(px + 10, py + 8, 1, 4);
          }
        } else if (t === 'road' || t === 'asphalt') {
          if (h1 < 0.09) {                      // 沥青裂纹
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(px + 10, py + 10, 8, 1);
            g.fillRect(px + 17, py + 11, 1, 7);
          } else if (h1 > 0.93) {               // 落叶/纸屑
            g.fillStyle = '#6b5a3c';
            g.fillRect(px + 9, py + 16, 3, 2);
            g.fillStyle = '#5a4c34';
            g.fillRect(px + 12, py + 18, 2, 1);
          }
        } else if (t === 'sidewalk') {
          if (h1 < 0.07) {                      // 口香糖渍
            g.fillStyle = 'rgba(20,20,20,0.4)';
            g.fillRect(px + 10 + Math.floor(h1 * 500) % 10, py + 10 + Math.floor(h1 * 500) % 10, 2, 2);
          }
        } else if (t === 'metal' || t === 'metalAlt' || t === 'labFloor' || t === 'coreFloor') {
          if (h1 < 0.07) {                      // 螺栓/污渍
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(px + 7 + Math.floor(h1 * 400) % 18, py + 7 + Math.floor(h1 * 400) % 18, 3, 2);
          } else if (h1 > 0.95) {               // 掉落螺栓
            g.fillStyle = '#59636e';
            g.fillRect(px + 12, py + 14, 2, 2);
            g.fillStyle = '#77828d';
            g.fillRect(px + 12, py + 14, 1, 1);
          }
        } else if (t === 'cafeFloor' || t === 'kitchen' || t === 'plank') {
          if (h1 < 0.08) {                      // 水渍/食物残渣
            g.fillStyle = 'rgba(40,36,28,0.45)';
            g.fillRect(px + 8 + Math.floor(h1 * 300) % 14, py + 9 + Math.floor(h1 * 300) % 14, 3, 2);
          }
        } else if (t === 'grate') {
          // 已有格栅纹理
        } else if (t === 'rubble') {
          if (h1 < 0.2) {                       // 碎玻璃反光
            g.fillStyle = 'rgba(200,220,235,0.5)';
            g.fillRect(px + 9 + Math.floor(h1 * 200) % 12, py + 11 + Math.floor(h1 * 200) % 10, 2, 1);
          }
        }
      }
    }
  }

  /* ================= 相机 ================= */""")

# ---------- 9. draw 中调用 drawAmbLife（在 NPC 绘制之后） ----------
rep("""    // 实体
    for (const e of this.entities) {
      const dx = e.x, dy = e.y + 6;""",
    """    // 环境生物（乌鸦/风滚草，参与 y 排序）
    this.drawAmbLife(g, draws);

    // 实体
    for (const e of this.entities) {
      const dx = e.x, dy = e.y + 6;""")

io.open(P, 'w', encoding='utf-8').write(src)
print('overworld patched OK')
