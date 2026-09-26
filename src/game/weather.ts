/* ============================================================
 * SCP-5000：绝对排斥 —— 天气系统
 * 雨 / 雷暴 / 灰烬 / 雪 / 沙尘暴 / 浓雾 / 上升余烬 / 异常孢子
 * 双层粒子（世界空间背景层 + 屏幕空间前景层）+ 屏幕色调 +
 * 地面涟漪 + 闪电调度 + 音频联动
 * 契合原著后启示录氛围：荒原雷雨、焚毁设施飘灰、死城浓雾、
 * 荒漠沙尘、收容井异常光点、579 深坑的现实之火
 * ============================================================ */

import { W, H, rng, clamp } from './core';
import { setWeatherAmb, sfx } from './audio';

export type WeatherKind =
  | 'clear' | 'rain' | 'storm' | 'ash' | 'snow' | 'dust' | 'fog' | 'embers' | 'spores';

export const WEATHER_NAMES: Record<WeatherKind, string> = {
  clear: '晴朗', rain: '降雨', storm: '雷暴', ash: '灰烬飘落',
  snow: '降雪', dust: '沙尘', fog: '浓雾', embers: '余烬', spores: '异常孢子',
};

interface WP {
  x: number; y: number;
  vx: number; vy: number;
  ph: number; sz: number; al: number;
  col?: string;
}

/* ---------------- 雾团贴图（预烘焙径向渐变） ---------------- */
let FOG_IMG: HTMLCanvasElement | null = null;
function fogImg(): HTMLCanvasElement {
  if (FOG_IMG) return FOG_IMG;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 72;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(64, 36, 4, 64, 36, 62);
  grd.addColorStop(0, 'rgba(196,204,212,0.5)');
  grd.addColorStop(0.6, 'rgba(186,194,204,0.24)');
  grd.addColorStop(1, 'rgba(186,194,204,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 72);
  FOG_IMG = cv;
  return cv;
}

/* ============================================================ */

export class Weather {
  kind: WeatherKind = 'clear';
  t = 0;
  /** 强度过渡（切天气时 0→1 淡入，避免粒子瞬间炸出） */
  private inten = 0;
  /** 沙尘阵风强度 0.15~1 */
  gust = 0.5;

  /** 世界空间粒子（雨背景丝 / 雪 / 灰烬 / 余烬 / 孢子） */
  private wparts: WP[] = [];
  /** 屏幕空间前景粒子（雨前景丝 / 雪前景 / 沙尘） */
  private sparts: WP[] = [];
  /** 地面涟漪（世界空间，雨落在地上） */
  private ripples: { x: number; y: number; t: number }[] = [];
  /** 雾团（屏幕空间缓慢漂移） */
  private fogBlobs: { x: number; y: number; vx: number; sc: number; ph: number }[] = [];

  /* 闪电：boltT 为闪光进程（-1 无），thunderT 为雷声倒计时 */
  private boltT = -1;
  private thunderT = -1;
  private nextBolt = 9;

  set(kind: WeatherKind) {
    if (this.kind === kind) return;
    this.kind = kind;
    this.inten = 0;
    this.buildPools(kind);
    this.boltT = -1;
    this.thunderT = -1;
    this.nextBolt = 5 + rng() * 9;
  }

  private buildPools(k: WeatherKind) {
    this.wparts = [];
    this.sparts = [];
    this.ripples = [];
    this.fogBlobs = [];
    const mk = (n: number, f: () => WP): WP[] => Array.from({ length: n }, f);
    if (k === 'rain' || k === 'storm') {
      const boost = k === 'storm' ? 1.5 : 1;
      const wvx = k === 'storm' ? -85 : -42;
      this.wparts = mk(Math.round(34 * boost), () => ({
        x: rng() * 2400, y: rng() * 1600,
        vx: wvx, vy: 300 + rng() * 120,
        ph: 0, sz: 6 + rng() * 3, al: 0.13 + rng() * 0.08,
      }));
      this.sparts = mk(Math.round(46 * boost), () => ({
        x: rng() * W, y: rng() * H,
        vx: wvx * 1.25, vy: 470 + rng() * 170,
        ph: 0, sz: 9 + rng() * 8, al: 0.2 + rng() * 0.16,
      }));
    } else if (k === 'snow') {
      this.wparts = mk(44, () => ({
        x: rng() * 2400, y: rng() * 1600,
        vx: 0, vy: 18 + rng() * 20,
        ph: rng() * 7, sz: 1, al: 0.26 + rng() * 0.24, col: '#dfe8f2',
      }));
      this.sparts = mk(30, () => ({
        x: rng() * W, y: rng() * H,
        vx: 0, vy: 42 + rng() * 30,
        ph: rng() * 7, sz: 2, al: 0.4 + rng() * 0.3, col: '#eaf1f8',
      }));
    } else if (k === 'ash') {
      this.wparts = mk(54, () => ({
        x: rng() * 2400, y: rng() * 1600,
        vx: 0, vy: 7 + rng() * 14,
        ph: rng() * 7, sz: rng() < 0.3 ? 2 : 1, al: 0.16 + rng() * 0.28, col: '#cfc8bd',
      }));
    } else if (k === 'embers') {
      this.wparts = mk(38, () => ({
        x: rng() * 2400, y: rng() * 1600,
        vx: 0, vy: -(14 + rng() * 30),
        ph: rng() * 7, sz: rng() < 0.25 ? 2 : 1, al: 0.3 + rng() * 0.4,
        col: rng() < 0.4 ? '#f0b054' : '#e08a3c',
      }));
    } else if (k === 'spores') {
      this.wparts = mk(44, () => ({
        x: rng() * 2400, y: rng() * 1600,
        vx: (rng() - 0.5) * 10, vy: (rng() - 0.5) * 8,
        ph: rng() * 7, sz: rng() < 0.3 ? 2 : 1, al: 0.15 + rng() * 0.35,
        col: rng() < 0.5 ? '#8fd8d0' : '#b08fe0',
      }));
    } else if (k === 'dust') {
      this.sparts = mk(64, () => ({
        x: rng() * W, y: rng() * H,
        vx: 150 + rng() * 170, vy: (rng() - 0.5) * 26,
        ph: rng() * 7, sz: rng() < 0.2 ? 2 : 1, al: 0.15 + rng() * 0.24, col: '#c0a87e',
      }));
    } else if (k === 'fog') {
      this.fogBlobs = Array.from({ length: 7 }, () => ({
        x: rng() * W, y: rng() * H,
        vx: 3 + rng() * 8, sc: 1.6 + rng() * 2.2, ph: rng() * 7,
      }));
    }
  }

  /* ================= 更新 ================= */

  update(dt: number, camX: number, camY: number, mw = 2400, mh = 1600) {
    this.t += dt;
    this.inten = Math.min(1, this.inten + dt / 1.4);
    const k = this.kind;

    /* 阵风包络（沙尘）：双正弦 + 钳制 */
    if (k === 'dust') {
      this.gust = clamp(
        0.42 + 0.34 * Math.sin(this.t * 0.09) + 0.24 * Math.sin(this.t * 0.023 + 2.1),
        0.15, 1,
      );
    }

    /* 世界空间粒子 */
    const swayHz = k === 'ash' ? 0.45 : k === 'spores' ? 0.3 : 0.8;
    const swayAmp = k === 'ash' ? 15 : k === 'spores' ? 6 : 8;
    for (const p of this.wparts) {
      p.x += (p.vx + Math.sin(this.t * swayHz + p.ph) * swayAmp) * dt;
      p.y += p.vy * dt;
      if (p.y > mh) { p.y -= mh; p.x = rng() * mw; }
      if (p.y < -4) { p.y += mh; p.x = rng() * mw; }
      if (p.x > mw) p.x -= mw;
      if (p.x < 0) p.x += mw;
    }

    /* 屏幕空间粒子 */
    for (const p of this.sparts) {
      const gustMul = k === 'dust' ? this.gust : 1;
      p.x += (p.vx * gustMul + Math.sin(this.t * 0.9 + p.ph) * (k === 'snow' ? 18 : 0)) * dt;
      p.y += p.vy * gustMul * dt;
      if (p.y > H) { p.y -= H + 8; p.x = rng() * W; }
      if (p.y < -8) { p.y += H + 8; p.x = rng() * W; }
      if (p.x < -12) p.x += W + 24;
      if (p.x > W + 12) p.x -= W + 24;
    }

    /* 雾团漂移 */
    for (const f of this.fogBlobs) {
      f.x += f.vx * dt;
      if (f.x > W + 140) f.x -= W + 280;
    }

    /* 雨天地面涟漪（相机可视区内随机落点） */
    if (k === 'rain' || k === 'storm') {
      if (rng() < dt * (k === 'storm' ? 20 : 13) && this.ripples.length < 26) {
        this.ripples.push({
          x: camX + rng() * W,
          y: camY + 30 + rng() * (H - 60),
          t: 0,
        });
      }
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].t += dt;
      if (this.ripples[i].t > 0.55) this.ripples.splice(i, 1);
    }

    /* 闪电调度（雷暴） */
    if (k === 'storm') {
      if (this.boltT >= 0) {
        this.boltT += dt;
        if (this.boltT > 0.3) this.boltT = -1;
      } else {
        this.nextBolt -= dt;
        if (this.nextBolt <= 0) {
          this.boltT = 0;
          this.thunderT = 0.45 + rng() * 1.4;
          this.nextBolt = 7 + rng() * 15;
        }
      }
      if (this.thunderT >= 0) {
        this.thunderT -= dt;
        if (this.thunderT < 0) { this.thunderT = -1; sfx('thunder'); }
      }
    }
  }

  /* ================= 绘制：世界空间背景层 =================
   * 需在 g.translate(-camX,-camY) 内调用（道具与角色之前） */
  drawBack(g: CanvasRenderingContext2D, camX: number, camY: number) {
    const k = this.kind;
    const inten = this.inten;
    if (k === 'clear' || inten <= 0) return;
    const vx0 = camX - 24, vx1 = camX + W + 24;
    const vy0 = camY - 24, vy1 = camY + H + 24;

    if (k === 'rain' || k === 'storm') {
      g.strokeStyle = `rgba(150,175,200,${0.16 * inten})`;
      g.lineWidth = 1;
      g.beginPath();
      for (const p of this.wparts) {
        if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
        const dx = p.vx * 0.024, dy = p.vy * 0.024;
        g.moveTo(Math.round(p.x), Math.round(p.y));
        g.lineTo(Math.round(p.x + dx), Math.round(p.y + dy));
      }
      g.stroke();
    } else {
      /* 点状粒子：雪 / 灰烬 / 余烬 / 孢子（带呼吸闪烁） */
      for (const p of this.wparts) {
        if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
        let a = p.al;
        if (k === 'ash') {
          a *= 0.55 + 0.45 * Math.sin(this.t * 2.2 + p.ph * 3);   // 翻转闪烁
        } else if (k === 'embers' || k === 'spores') {
          a *= 0.45 + 0.55 * Math.sin(this.t * 2.6 + p.ph * 4);
        }
        g.globalAlpha = clamp(a, 0, 1) * inten;
        g.fillStyle = p.col || '#dfe8f2';
        g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      }
      g.globalAlpha = 1;
    }

    /* 地面涟漪 */
    if (this.ripples.length) {
      g.lineWidth = 1;
      for (const r of this.ripples) {
        const p = r.t / 0.55;
        g.strokeStyle = `rgba(180,205,225,${(1 - p) * 0.3 * inten})`;
        g.beginPath();
        g.ellipse(r.x, r.y, 1 + p * 6, 0.5 + p * 3, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }

  /* ================= 绘制：屏幕空间前景层 =================
   * 在世界矩阵 restore 之后、HUD 之前调用 */
  drawFront(g: CanvasRenderingContext2D) {
    const k = this.kind;
    const inten = this.inten;
    if (k === 'clear' || inten <= 0) return;

    /* 屏幕色调 */
    let tint: string | null = null;
    if (k === 'rain') tint = `rgba(38,58,88,${0.1 * inten})`;
    else if (k === 'storm') tint = `rgba(28,40,64,${0.16 * inten})`;
    else if (k === 'ash') tint = `rgba(132,114,92,${0.05 * inten})`;
    else if (k === 'snow') tint = `rgba(160,180,210,${0.05 * inten})`;
    else if (k === 'dust') tint = `rgba(150,120,80,${(0.04 + 0.08 * this.gust) * inten})`;
    else if (k === 'fog') tint = `rgba(182,192,202,${0.04 * inten})`;
    if (tint) { g.fillStyle = tint; g.fillRect(0, 0, W, H); }

    /* 前景粒子 */
    if (k === 'rain' || k === 'storm') {
      g.strokeStyle = `rgba(170,196,220,${0.3 * inten})`;
      g.lineWidth = 1;
      g.beginPath();
      for (const p of this.sparts) {
        const dx = p.vx * 0.026, dy = p.vy * 0.026;
        g.moveTo(Math.round(p.x), Math.round(p.y));
        g.lineTo(Math.round(p.x + dx), Math.round(p.y + dy));
      }
      g.stroke();
    } else if (k === 'dust') {
      for (const p of this.sparts) {
        g.globalAlpha = p.al * inten * (0.6 + 0.4 * this.gust);
        g.fillStyle = p.col || '#c0a87e';
        g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      }
      g.globalAlpha = 1;
    } else if (k === 'snow') {
      for (const p of this.sparts) {
        g.globalAlpha = p.al * inten;
        g.fillStyle = p.col || '#eaf1f8';
        g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      }
      g.globalAlpha = 1;
    }

    /* 雾团（多层漂移 + 呼吸） */
    if (this.fogBlobs.length) {
      const img = fogImg();
      for (const f of this.fogBlobs) {
        const breathe = 0.06 + 0.05 * Math.sin(this.t * 0.23 + f.ph);
        g.globalAlpha = breathe * inten;
        const w = img.width * f.sc, h = img.height * f.sc;
        g.drawImage(img, Math.round(f.x - w / 2), Math.round(f.y - h / 2), w, h);
      }
      g.globalAlpha = 1;
    }

    /* 闪电白闪（2~3 次快速闪烁的脉冲包络） */
    if (this.boltT >= 0) {
      const flick = Math.max(0, Math.sin(this.boltT * 38)) ** 2;
      if (flick > 0.01) {
        g.fillStyle = `rgba(238,244,255,${flick * 0.68})`;
        g.fillRect(0, 0, W, H);
      }
    }
  }
}

/* ---------------- 地图天气绑定（原著氛围） ----------------
 * wild_road  66号公路荒原 → 雷暴（原文：雨幕中的长途跋涉）
 * greenwater 绿水镇       → 降雨（阴雨小镇，冲洗过的街道）
 * s19_out    Site-19 外围 → 灰烬（设施焚毁后灰烬飘落）
 * jrn_desert 荒漠公路     → 沙尘（戈壁阵风沙尘）
 * jrn_city   死城         → 浓雾（无人都市的死寂雾霭）
 * jrn_coast  海岸电台     → 降雨（海风雨）
 * s62c_deep  收容井       → 异常孢子（普纽玛域幽光）
 * pit        579 收容室   → 上升余烬（现实之火）
 */
export const MAP_WEATHER: Record<string, WeatherKind> = {
  wild_road: 'storm',
  greenwater: 'rain',
  s19_out: 'ash',
  jrn_desert: 'dust',
  jrn_city: 'fog',
  jrn_coast: 'rain',
  s62c_deep: 'spores',
  pit: 'embers',
};

/** 天气 → 环境音频层 */
export function weatherAmbOf(k: WeatherKind): { kind: 'rain' | 'wind'; vol: number } | null {
  if (k === 'rain') return { kind: 'rain', vol: 1 };
  if (k === 'storm') return { kind: 'rain', vol: 1.6 };
  if (k === 'dust') return { kind: 'wind', vol: 1.2 };
  return null;
}
