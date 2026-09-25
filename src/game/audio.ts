/* ============================================================
 * SCP-5000：绝对排斥 —— 程序化芯片音乐 & 音效引擎 v2
 * （WebAudio，无任何外部素材）
 *  v2 增强：立体声声场 / 回声总线 / 副低音 / 颤音 / 压缩器母带
 *           双段落结构（A+B）/ 增强鼓组（底鼓/军鼓/镲/桶鼓）
 *           环境音层（风声/低鸣）/ 曲目平滑交叉淡出
 * ============================================================ */

import { CFG } from './core';

/* ---------------- 声部 / 音轨数据结构 ---------------- */

export interface Voice {
  wave: 'square' | 'triangle' | 'sawtooth' | 'sine';
  vol: number;
  notes: [number, number, number][];   // [midi, 起始拍, 时值拍]
  detune?: number;       // 音分
  dual?: boolean;        // 双振荡器失谐（加厚）
  pan?: number;          // -1..1 立体声
  vib?: number;          // 颤音深度（音分）
  vibRate?: number;      // 颤音速率 Hz
  echo?: number;         // 回声发送量 0..1
  sub?: boolean;         // 附加 -12 半音副振荡器
  attack?: number;       // 起音秒
  gate?: number;         // 音长比例（默认 0.92）
}
export type DrumKind = 'k' | 's' | 'h' | 't' | 'c' | 'o';
export interface DrumVoice { vol: number; pattern: [number, string][]; } // [拍, 类型]
export interface AmbDef { kind: 'wind' | 'hum' | 'deep' | 'static'; vol: number; }
export interface Track {
  bpm: number;
  beats: number;
  voices: Voice[];
  drums?: DrumVoice;
  amb?: AmbDef;
}

/* ---------------- 音符工具 ---------------- */
const n = (m: number, s: number, d: number): [number, number, number] => [m, s, d];
const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** 琶音生成：chords 每组为一个和弦（MIDI 数组），step 步长（拍），pattern 和弦内索引序列（-1 休止） */
function arpV(
  chords: number[][], step: number, pattern: number[], offset = 0, oct = 0, gate = 0.9,
): [number, number, number][] {
  const out: [number, number, number][] = [];
  let t = offset;
  for (const ch of chords) {
    for (const pi of pattern) {
      if (pi >= 0) out.push([ch[pi % ch.length] + 12 * (1 + Math.floor(pi / ch.length)) + 12 * oct, t, step * gate]);
      t += step;
    }
  }
  return out;
}

/** 低音生成：roots 每小节根音；hold 长音时值；pickup 为 true 时小节末补一个五度过渡音 */
function bassV(roots: number[], hold = 3.5, pickup = true): [number, number, number][] {
  const out: [number, number, number][] = [];
  roots.forEach((r, i) => {
    const b = i * 4;
    out.push([r, b, hold]);
    if (pickup) out.push([r + 7, b + 3.5, 0.45]);
  });
  return out;
}

/** 驱动低音：每小节按 rhythm 重复根音节奏型 */
function driveBass(roots: number[], rhythm: number[] = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]): [number, number, number][] {
  const out: [number, number, number][] = [];
  roots.forEach((r, i) => {
    const b = i * 4;
    rhythm.forEach((t, k) => out.push([r + (k % 4 === 3 ? 0 : 0), b + t, 0.42]));
  });
  return out;
}

/** 和弦铺底：每组和弦的所有音持续 sustain 拍 */
function padV(chords: number[][], sustain = 4, offset = 0, oct = 0): [number, number, number][] {
  const out: [number, number, number][] = [];
  chords.forEach((ch, i) => {
    ch.forEach((m) => out.push([m + 12 * oct, offset + i * sustain, sustain]));
  });
  return out;
}

/** 反拍和弦切分 */
function stabs(chords: number[][], at: number[] = [1.5, 3.5]): [number, number, number][] {
  const out: [number, number, number][] = [];
  chords.forEach((ch, i) => at.forEach((t, k) => out.push([ch[k % ch.length], i * 4 + t, 0.3])));
  return out;
}

/** 鼓组：一小节 pattern 复制 n 遍 */
function bars(pat: [number, string][], nbars: number): [number, string][] {
  const out: [number, string][] = [];
  for (let b = 0; b < nbars; b++) for (const [t, k] of pat) out.push([t + b * 4, k]);
  return out;
}

/* ---------------- 和弦（MIDI） ---------------- */
const Am = [57, 60, 64], Fm = [53, 57, 60], Cc = [48, 52, 55], Gc = [55, 59, 62];
const Dm = [50, 53, 57], Ec = [52, 56, 59], Em = [52, 55, 59], Bb = [46, 50, 53];
const hi = (cs: number[][], o = 1) => cs.map((c) => c.map((m) => m + 12 * o));

/* ============================================================
 * 音轨数据
 * ============================================================ */

const TRACKS: Record<string, Track> = {
  /* ---- 标题：「为什么」主题 —— 缓慢、庄严（A小调 · A+B双段） ---- */
  title: {
    bpm: 80, beats: 32,
    voices: [
      { wave: 'square', vol: 0.135, pan: -0.12, echo: 0.35, vib: 5, vibRate: 4.5, notes: [
        n(76, 0, 2), n(72, 2, 1), n(74, 3, 1),
        n(72, 4, 3), n(69, 7, 1),
        n(67, 8, 2), n(76, 10, 1), n(74, 11, 1),
        n(72, 12, 3.5),
        n(69, 16, 1), n(72, 17, 1), n(76, 18, 2),
        n(77, 20, 2), n(76, 22, 1), n(72, 23, 1),
        n(74, 24, 2), n(76, 26, 1), n(77, 27, 1),
        n(76, 28, 3.5),
      ] },
      { wave: 'triangle', vol: 0.075, pan: 0.18, notes: [
        n(69, 0, 4), n(65, 4, 4), n(64, 8, 4), n(62, 12, 4),
        n(64, 16, 4), n(65, 20, 4), n(62, 24, 4), n(68, 28, 4),
      ] },
      { wave: 'triangle', vol: 0.2, sub: true, notes: bassV([45, 41, 48, 43, 45, 41, 50, 40]) },
      { wave: 'sawtooth', vol: 0.032, dual: true, detune: 12, notes: padV([Am, Fm, Cc, Gc, Am, Fm, Dm, Ec], 4) },
      { wave: 'sine', vol: 0.05, pan: 0.24, echo: 0.5, notes: arpV([Am, Fm, Cc, Gc], 0.5, [0, 1, 2, 1, 0, 1, 2, 1], 16) },
    ],
    drums: { vol: 0.07, pattern: [...bars([[0, 'k'], [2, 'h']], 8), [0, 'c'], [16, 'c']] as [number, string][] },
  },

  /* ---- Site-06：压抑、机械、暗（低音固定音型） ---- */
  site06: {
    bpm: 104, beats: 32,
    voices: [
      { wave: 'triangle', vol: 0.2, sub: true, notes: [
        ...[0, 4, 8, 12, 16, 20, 24, 28].map((b) => n(38, b, 0.5)),
        n(38, 0.5, 0.5), n(41, 1, 0.5), n(38, 1.5, 0.5),
        n(43, 2, 0.5), n(38, 2.5, 0.5), n(45, 3, 0.5), n(41, 3.5, 0.5),
        n(38, 4.5, 0.5), n(41, 5, 0.5), n(38, 5.5, 0.5),
        n(43, 6, 0.5), n(38, 6.5, 0.5), n(36, 7, 0.5), n(38, 7.5, 0.5),
        n(38, 12.5, 0.5), n(41, 13, 0.5), n(38, 13.5, 0.5),
        n(46, 14, 0.5), n(44, 14.5, 0.5), n(43, 15, 0.5), n(41, 15.5, 0.5),
        n(38, 20.5, 0.5), n(41, 21, 0.5), n(38, 21.5, 0.5),
        n(43, 22, 0.5), n(38, 22.5, 0.5), n(45, 23, 0.5), n(41, 23.5, 0.5),
        n(36, 28.5, 0.5), n(38, 29, 0.5), n(36, 29.5, 0.5),
        n(34, 30, 0.5), n(36, 30.5, 0.5), n(38, 31, 0.5), n(41, 31.5, 0.5),
      ] },
      { wave: 'square', vol: 0.085, pan: -0.1, echo: 0.25, notes: [
        n(62, 0, 0.5), n(65, 2, 0.5), n(64, 4, 0.5), n(62, 6, 0.5),
        n(65, 8, 0.5), n(67, 10, 0.5), n(65, 12, 0.5), n(64, 14, 0.5),
        n(70, 16, 0.5), n(69, 18, 0.5), n(67, 20, 0.5), n(65, 22, 0.5),
        n(65, 26, 0.5), n(62, 28, 0.5), n(61, 30, 0.5),
      ] },
      { wave: 'sawtooth', vol: 0.03, dual: true, detune: 10, notes: padV([Am, Am, Fm, Ec, Am, Am, Bb, Ec], 8) },
      { wave: 'sine', vol: 0.045, pan: 0.26, echo: 0.45, notes: [
        n(77, 4, 0.25), n(74, 12, 0.25), n(81, 20, 0.25), n(77, 28, 0.25),
      ] },
    ],
    drums: {
      vol: 0.1,
      pattern: [
        ...bars([[0, 'k'], [1, 'h'], [2, 'k'], [3, 'h'], [3.5, 'h']], 8),
        [14, 't'], [15, 't'], [30, 't'], [31, 't'],
      ] as [number, string][],
    },
    amb: { kind: 'hum', vol: 0.05 },
  },

  /* ---- 荒野：孤寂的公路 ---- */
  wild: {
    bpm: 96, beats: 32,
    voices: [
      { wave: 'square', vol: 0.125, pan: -0.1, vib: 4, vibRate: 4, echo: 0.3, notes: [
        n(69, 0, 1.5), n(72, 1.5, 0.5), n(76, 2, 2),
        n(74, 4, 1.5), n(72, 5.5, 0.5), n(69, 6, 2),
        n(67, 8, 1), n(69, 9, 1), n(72, 10, 2),
        n(74, 12, 2.5),
        n(76, 16, 1.5), n(79, 17.5, 0.5), n(81, 18, 2),
        n(79, 20, 1.5), n(76, 21.5, 0.5), n(74, 22, 2),
        n(72, 24, 1), n(76, 25, 1), n(74, 26, 1), n(72, 27, 1),
        n(69, 28, 3.5),
      ] },
      { wave: 'triangle', vol: 0.07, pan: 0.16, notes: [
        n(64, 0, 4), n(62, 4, 4), n(60, 8, 4), n(62, 12, 4),
        n(64, 16, 4), n(67, 20, 4), n(64, 24, 4), n(64, 28, 4),
      ] },
      { wave: 'triangle', vol: 0.2, sub: true, notes: bassV([45, 41, 48, 43, 45, 41, 48, 40]) },
      { wave: 'sawtooth', vol: 0.03, dual: true, detune: 12, notes: padV([Am, Fm, Cc, Gc, Am, Fm, Cc, Ec], 4) },
      { wave: 'triangle', vol: 0.05, pan: 0.25, echo: 0.4, notes: arpV([Am, Fm, Cc, Gc, Am, Fm, Cc, Ec], 0.5, [0, 2, 1, 2], 8, 1) },
    ],
    drums: { vol: 0.06, pattern: bars([[0, 'k'], [2, 'h']], 8) },
    amb: { kind: 'wind', vol: 0.07 },
  },

  /* ---- 绿水镇：死寂小镇的挽歌 ---- */
  town: {
    bpm: 84, beats: 32,
    voices: [
      { wave: 'triangle', vol: 0.15, pan: -0.08, vib: 3, vibRate: 3.5, echo: 0.3, notes: [
        n(72, 0, 1.5), n(74, 1.5, 0.5), n(76, 2, 1), n(81, 3, 1),
        n(79, 4, 1.5), n(76, 5.5, 0.5), n(74, 6, 2),
        n(72, 8, 1.5), n(71, 9.5, 0.5), n(69, 10, 1), n(72, 11, 1),
        n(74, 12, 2), n(71, 14, 2),
        n(72, 16, 1.5), n(74, 17.5, 0.5), n(76, 18, 1), n(81, 19, 1),
        n(84, 20, 1.5), n(81, 21.5, 0.5), n(79, 22, 2),
        n(77, 24, 1), n(76, 25, 1), n(74, 26, 2),
        n(72, 28, 2), n(69, 30, 2),
      ] },
      { wave: 'sine', vol: 0.16, sub: true, notes: bassV([45, 41, 43, 40, 45, 41, 43, 45], 3.5) },
      { wave: 'sawtooth', vol: 0.026, dual: true, detune: 10, notes: padV([Am, Fm, Gc, Ec, Am, Fm, Gc, Am], 4) },
      { wave: 'sine', vol: 0.045, pan: 0.28, echo: 0.55, notes: arpV([Am, Fm, Gc, Ec, Am, Fm, Gc, Am], 1, [2, 1, 0], 0, 1) },
    ],
    amb: { kind: 'wind', vol: 0.045 },
  },

  /* ---- 安全屋（深夜）：微弱的暖光 ---- */
  safehouse: {
    bpm: 76, beats: 32,
    voices: [
      { wave: 'sine', vol: 0.14, pan: -0.08, vib: 4, vibRate: 3, notes: [
        n(69, 0, 2), n(72, 2, 2), n(76, 4, 2), n(77, 6, 2),
        n(76, 8, 2), n(72, 10, 2), n(71, 12, 2), n(67, 14, 2),
        n(69, 16, 2), n(72, 18, 2), n(76, 20, 2), n(79, 22, 2),
        n(77, 24, 3), n(74, 27, 1), n(72, 28, 3.5),
      ] },
      { wave: 'triangle', vol: 0.1, pan: 0.14, notes: [
        n(64, 0, 4), n(64, 4, 4), n(64, 8, 4), n(60, 12, 4),
        n(64, 16, 4), n(64, 20, 4), n(62, 24, 4), n(60, 28, 4),
      ] },
      { wave: 'triangle', vol: 0.17, sub: true, notes: bassV([45, 48, 41, 43, 45, 48, 43, 48], 3.5) },
      { wave: 'sawtooth', vol: 0.024, dual: true, detune: 10, notes: padV([Am, Cc, Fm, Gc, Am, Cc, Gc, Cc], 4) },
      { wave: 'sine', vol: 0.05, pan: 0.26, echo: 0.5, notes: arpV([Am, Cc, Fm, Gc, Am, Cc, Gc, Cc], 0.5, [0, 1, 2, 1], 8, 1) },
    ],
    drums: { vol: 0.045, pattern: bars([[0, 'k']], 8) },
  },

  /* ---- Site-19：工业压迫 ---- */
  s19: {
    bpm: 116, beats: 32,
    voices: [
      { wave: 'square', vol: 0.16, sub: true, notes: driveBass([40, 40, 36, 38, 40, 40, 36, 43]) },
      { wave: 'sawtooth', vol: 0.07, pan: -0.1, echo: 0.2, notes: [
        n(64, 0, 0.25), n(64, 0.5, 0.25), n(64, 1, 0.25), n(65, 2, 0.25), n(65, 2.5, 0.25),
        n(64, 4, 0.25), n(64, 4.5, 0.25), n(64, 5, 0.25), n(67, 6, 0.25), n(67, 6.5, 0.25),
        n(64, 8, 0.25), n(64, 8.5, 0.25), n(64, 9, 0.25), n(65, 10, 0.25), n(65, 10.5, 0.25),
        n(69, 12, 0.25), n(67, 12.5, 0.25), n(65, 13, 0.25), n(64, 13.5, 0.25), n(64, 14, 0.25), n(62, 14.5, 0.25),
        n(64, 16, 0.25), n(64, 16.5, 0.25), n(64, 17, 0.25), n(65, 18, 0.25), n(65, 18.5, 0.25),
        n(67, 20, 0.25), n(67, 20.5, 0.25), n(67, 21, 0.25), n(70, 22, 0.25), n(70, 22.5, 0.25),
        n(64, 24, 0.25), n(64, 24.5, 0.25), n(64, 25, 0.25), n(65, 26, 0.25), n(65, 26.5, 0.25),
        n(69, 28, 0.25), n(67, 28.5, 0.25), n(65, 29, 0.25), n(64, 29.5, 0.25), n(62, 30, 0.25), n(64, 30.5, 0.25),
      ] },
      { wave: 'square', vol: 0.06, pan: 0.2, echo: 0.35, notes: stabs([Em, Em, Cc, Dm, Em, Em, Cc, Gc]) },
      { wave: 'sawtooth', vol: 0.026, dual: true, detune: 10, notes: padV([Em, Em, Cc, Dm, Em, Em, Cc, Gc], 4, 0, 1) },
    ],
    drums: {
      vol: 0.13,
      pattern: [
        ...bars([[0, 'k'], [1, 'h'], [2, 's'], [3, 'h'], [3.5, 'h']], 8),
        [15.5, 't'], [31.5, 't'], [16, 'c'],
      ] as [number, string][],
    },
    amb: { kind: 'hum', vol: 0.06 },
  },

  /* ---- 战斗：驱动（E小调） ---- */
  battle: {
    bpm: 150, beats: 32,
    voices: [
      { wave: 'square', vol: 0.16, sub: true, notes: driveBass([40, 36, 43, 38, 40, 36, 43, 38]) },
      { wave: 'square', vol: 0.12, pan: -0.12, echo: 0.25, notes: [
        ...arpV([Em, Cc], 0.5, [0, 1, 2, 1, 0, 1, 2, 3], 0, 1),
        n(74, 8, 0.5), n(77, 8.5, 0.5), n(81, 9, 0.5), n(77, 9.5, 0.5),
        n(74, 10, 0.5), n(77, 10.5, 0.5), n(81, 11, 0.5), n(82, 11.5, 0.5),
        ...arpV([Em, Cc], 0.5, [0, 1, 2, 1, 0, 1, 2, 3], 16, 1),
        n(83, 24, 0.5), n(81, 24.5, 0.5), n(79, 25, 0.5), n(77, 25.5, 0.5),
        n(76, 26, 0.5), n(74, 26.5, 0.5), n(71, 27, 0.5), n(74, 27.5, 0.5),
        n(76, 28, 0.5), n(74, 28.5, 0.5), n(71, 29, 0.5), n(74, 29.5, 0.5),
        n(76, 30, 0.5), n(79, 30.5, 0.5), n(83, 31, 1),
      ] },
      { wave: 'triangle', vol: 0.08, pan: 0.18, notes: stabs([Em, Cc, Gc, Dm, Em, Cc, Dm, Bb], [2.5, 3.5]) },
      { wave: 'sawtooth', vol: 0.024, dual: true, detune: 12, notes: padV([Em, Cc, Gc, Dm, Em, Cc, Dm, Bb], 4, 0, 1) },
    ],
    drums: {
      vol: 0.15,
      pattern: [
        ...bars([[0, 'k'], [0.5, 'h'], [1, 'h'], [1.5, 'h'], [2, 's'], [2.5, 'h'], [3, 'k'], [3.5, 'h']], 8),
        [0, 'c'], [16, 'c'], [14, 't'], [15, 't'], [30, 't'], [31, 't'],
      ] as [number, string][],
    },
  },

  /* ---- Boss：Zeta-19 队长 / 强敌（A和声小调） ---- */
  boss: {
    bpm: 158, beats: 32,
    voices: [
      { wave: 'square', vol: 0.17, sub: true, notes: driveBass([45, 41, 40, 45, 45, 50, 40, 40]) },
      { wave: 'sawtooth', vol: 0.095, pan: -0.12, echo: 0.25, notes: [
        n(72, 0, 0.25), n(75, 0.25, 0.25), n(79, 0.5, 0.25), n(75, 0.75, 0.25),
        n(72, 1, 0.25), n(75, 1.25, 0.25), n(79, 1.5, 0.25), n(80, 1.75, 0.25),
        n(70, 2, 0.25), n(73, 2.25, 0.25), n(77, 2.5, 0.25), n(73, 2.75, 0.25),
        n(70, 3, 0.25), n(73, 3.25, 0.25), n(77, 3.5, 0.25), n(78, 3.75, 0.25),
        n(75, 4, 0.5), n(75, 4.75, 0.25), n(74, 5, 0.5), n(74, 5.75, 0.25),
        n(72, 6, 0.5), n(72, 6.75, 0.25), n(70, 7, 0.5), n(70, 7.75, 0.25),
        n(72, 8, 0.25), n(75, 8.25, 0.25), n(79, 8.5, 0.25), n(75, 8.75, 0.25),
        n(72, 9, 0.25), n(75, 9.25, 0.25), n(79, 9.5, 0.25), n(80, 9.75, 0.25),
        n(82, 10, 0.5), n(80, 10.75, 0.25), n(79, 11, 0.5), n(77, 11.75, 0.25),
        n(75, 12, 0.5), n(74, 12.75, 0.25), n(72, 13, 0.5), n(70, 13.75, 0.25),
        n(68, 14, 0.5), n(68, 14.75, 0.25), n(68, 15, 0.5), n(68, 15.75, 0.25),
        n(81, 16, 0.25), n(80, 16.25, 0.25), n(76, 16.5, 0.25), n(72, 16.75, 0.25),
        n(81, 17, 0.25), n(80, 17.25, 0.25), n(76, 17.5, 0.25), n(72, 17.75, 0.25),
        n(74, 18, 0.25), n(77, 18.25, 0.25), n(81, 18.5, 0.25), n(77, 18.75, 0.25),
        n(74, 19, 0.25), n(77, 19.25, 0.25), n(81, 19.5, 0.25), n(82, 19.75, 0.25),
        n(84, 20, 1), n(83, 21, 0.5), n(81, 21.5, 0.5), n(80, 22, 1), n(77, 23, 1),
        n(76, 24, 0.75), n(74, 24.75, 0.25), n(72, 25, 0.75), n(71, 25.75, 0.25),
        n(69, 26, 1), n(68, 27, 1), n(69, 28, 0.5), n(71, 28.5, 0.5),
        n(72, 29, 0.5), n(76, 29.5, 0.5), n(80, 30, 0.5), n(83, 30.5, 1.5),
      ] },
      { wave: 'square', vol: 0.085, pan: 0.16, notes: [
        n(57, 0, 0.35), n(57, 0.5, 0.35), n(57, 1, 0.35), n(55, 1.5, 0.35),
        n(53, 2, 0.35), n(53, 2.5, 0.35), n(53, 3, 0.35), n(52, 3.5, 0.35),
        n(57, 4, 0.35), n(57, 4.5, 0.35), n(57, 5, 0.35), n(55, 5.5, 0.35),
        n(53, 6, 0.35), n(53, 6.5, 0.35), n(50, 7, 0.35), n(52, 7.5, 0.35),
        n(57, 8, 0.35), n(57, 8.5, 0.35), n(57, 9, 0.35), n(55, 9.5, 0.35),
        n(53, 10, 0.35), n(53, 10.5, 0.35), n(57, 11, 0.35), n(59, 11.5, 0.35),
        n(52, 12, 0.35), n(52, 12.5, 0.35), n(52, 13, 0.35), n(51, 13.5, 0.35),
        n(51, 14, 0.35), n(51, 14.5, 0.35), n(52, 15, 0.35), n(54, 15.5, 0.35),
        n(57, 16, 0.35), n(57, 16.5, 0.35), n(57, 17, 0.35), n(57, 17.5, 0.35),
        n(53, 18, 0.35), n(53, 18.5, 0.35), n(53, 19, 0.35), n(53, 19.5, 0.35),
        n(55, 20, 0.35), n(55, 20.5, 0.35), n(55, 21, 0.35), n(55, 21.5, 0.35),
        n(50, 22, 0.35), n(50, 22.5, 0.35), n(52, 23, 0.35), n(54, 23.5, 0.35),
        n(57, 24, 0.35), n(57, 24.5, 0.35), n(55, 25, 0.35), n(55, 25.5, 0.35),
        n(52, 26, 0.35), n(52, 26.5, 0.35), n(51, 27, 0.35), n(51, 27.5, 0.35),
        n(52, 28, 0.35), n(54, 28.5, 0.35), n(56, 29, 0.35), n(59, 29.5, 0.35),
        n(60, 30, 0.5), n(63, 30.5, 0.5), n(64, 31, 0.5), n(69, 31.5, 0.5),
      ] },
      { wave: 'sawtooth', vol: 0.024, dual: true, detune: 12, notes: padV([Am, Fm, Ec, Am, Am, Dm, Ec, Ec], 4, 0, 1) },
    ],
    drums: {
      vol: 0.16,
      pattern: [
        ...bars([[0, 'k'], [0.5, 'h'], [1, 'h'], [1.5, 'h'], [2, 's'], [2.5, 'h'], [3, 'k'], [3.5, 'h']], 8),
        [0, 'c'], [16, 'c'], [14, 't'], [15, 't'], [23, 't'], [30, 't'], [31, 't'],
      ] as [number, string][],
    },
  },

  /* ---- 细长人影：不和谐持续音 ---- */
  slender: {
    bpm: 60, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.045, dual: true, detune: 14, notes: [n(45, 0, 8), n(46, 8, 8)] },
      { wave: 'sawtooth', vol: 0.04, pan: 0.3, echo: 0.4, notes: [n(57, 0, 8), n(58, 8, 8)] },
      { wave: 'sine', vol: 0.07, pan: -0.2, vib: 6, vibRate: 2, notes: [n(69, 0, 4), n(70, 4, 4), n(69, 8, 4), n(67, 12, 4)] },
      { wave: 'triangle', vol: 0.09, sub: true, notes: [n(33, 0, 8), n(33, 8, 8)] },
      { wave: 'sine', vol: 0.03, pan: 0.4, echo: 0.6, notes: [n(81, 2, 0.5), n(80, 10, 0.5)] },
    ],
    amb: { kind: 'static', vol: 0.035 },
  },

  /* ---- 终章：庄严圣咏 ---- */
  final: {
    bpm: 76, beats: 32,
    voices: [
      { wave: 'sawtooth', vol: 0.05, dual: true, detune: 12, notes: padV([Am, Fm, Cc, Gc, Am, Fm, Dm, Ec], 4) },
      { wave: 'sawtooth', vol: 0.04, dual: true, detune: 12, pan: 0.2, notes: padV([Am, Fm, Cc, Gc, Am, Fm, Dm, Ec], 4, 0, 1) },
      { wave: 'triangle', vol: 0.15, sub: true, notes: bassV([45, 41, 48, 43, 45, 41, 50, 40], 3.5) },
      { wave: 'square', vol: 0.05, pan: -0.15, echo: 0.5, notes: [
        n(72, 0, 2), n(74, 2, 2), n(76, 4, 2), n(77, 6, 2),
        n(76, 8, 2), n(74, 10, 2), n(72, 12, 2), n(71, 14, 2),
        n(72, 16, 2), n(76, 18, 2), n(79, 20, 2), n(81, 22, 2),
        n(79, 24, 2), n(77, 26, 2), n(76, 28, 2), n(74, 30, 2),
      ] },
      { wave: 'sine', vol: 0.06, pan: 0.25, echo: 0.55, notes: arpV([Am, Fm, Cc, Gc, Am, Fm, Dm, Ec], 1, [2, 1, 0, 1], 0, 1) },
    ],
    drums: { vol: 0.05, pattern: bars([[0, 'k']], 8) },
    amb: { kind: 'deep', vol: 0.055 },
  },

  /* ---- 结局A：微光（C大调 · 希望） ---- */
  endA: {
    bpm: 84, beats: 32,
    voices: [
      { wave: 'square', vol: 0.115, pan: -0.1, vib: 4, vibRate: 4, echo: 0.35, notes: [
        n(72, 0, 1), n(76, 1, 1), n(79, 2, 2), n(77, 4, 1), n(76, 5, 1),
        n(74, 6, 2), n(72, 8, 1), n(74, 9, 1), n(76, 10, 2), n(72, 12, 3.5),
        n(76, 16, 1), n(79, 17, 1), n(84, 18, 2), n(83, 20, 1), n(79, 21, 1),
        n(81, 22, 2), n(79, 24, 1), n(77, 25, 1), n(76, 26, 1), n(74, 27, 1),
        n(72, 28, 3.5),
      ] },
      { wave: 'triangle', vol: 0.075, pan: 0.16, notes: [
        n(67, 0, 4), n(67, 4, 4), n(64, 8, 4), n(64, 12, 4),
        n(67, 16, 4), n(67, 20, 4), n(65, 24, 4), n(64, 28, 4),
      ] },
      { wave: 'triangle', vol: 0.17, sub: true, notes: bassV([48, 43, 45, 41, 48, 43, 41, 48], 3.5) },
      { wave: 'sawtooth', vol: 0.024, dual: true, detune: 10, notes: padV([Cc, Gc, Am, Fm, Cc, Gc, Fm, Cc], 4) },
      { wave: 'sine', vol: 0.05, pan: 0.28, echo: 0.55, notes: arpV([Cc, Gc, Am, Fm, Cc, Gc, Fm, Cc], 0.5, [0, 1, 2, 1], 8, 1) },
    ],
    drums: { vol: 0.05, pattern: bars([[0, 'k'], [2, 'h']], 8) },
  },

  /* ---- 结局B：寂静 ---- */
  endB: {
    bpm: 56, beats: 32,
    voices: [
      { wave: 'sine', vol: 0.13, pan: -0.05, vib: 3, vibRate: 2.5, notes: [
        n(69, 0, 4), n(72, 4, 4), n(71, 8, 4), n(64, 12, 4),
        n(69, 16, 4), n(67, 20, 4), n(69, 24, 4), n(64, 28, 4),
      ] },
      { wave: 'triangle', vol: 0.12, sub: true, notes: bassV([45, 41, 43, 40, 45, 43, 40, 40], 4, false) },
      { wave: 'sawtooth', vol: 0.018, dual: true, detune: 10, notes: padV([Am, Fm, Gc, Ec, Am, Gc, Ec, Ec], 4) },
    ],
    amb: { kind: 'deep', vol: 0.04 },
  },

  /* ---- 追逃：序章无护具潜行 —— 紧张、急促 ---- */
  chase: {
    bpm: 140, beats: 32,
    voices: [
      { wave: 'square', vol: 0.15, sub: true, notes: driveBass([45, 45, 41, 43, 45, 45, 41, 43], [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) },
      { wave: 'square', vol: 0.1, pan: -0.12, echo: 0.25, notes: [
        n(62, 0, 0.5), n(65, 0.5, 0.5), n(62, 1, 0.5), n(67, 1.5, 0.5),
        n(65, 2, 0.5), n(62, 2.5, 0.5), n(60, 3, 1),
        n(62, 4, 0.5), n(65, 4.5, 0.5), n(62, 5, 0.5), n(67, 5.5, 0.5),
        n(70, 6, 0.5), n(67, 6.5, 0.5), n(65, 7, 1),
        n(62, 8, 0.5), n(65, 8.5, 0.5), n(62, 9, 0.5), n(65, 9.5, 0.5),
        n(67, 10, 0.5), n(70, 10.5, 0.5), n(72, 11, 1),
        n(70, 12, 0.5), n(67, 12.5, 0.5), n(65, 13, 0.5), n(62, 13.5, 0.5),
        n(60, 14, 1.5), n(62, 15.5, 0.5),
        n(64, 16, 0.5), n(67, 16.5, 0.5), n(64, 17, 0.5), n(69, 17.5, 0.5),
        n(67, 18, 0.5), n(64, 18.5, 0.5), n(62, 19, 1),
        n(64, 20, 0.5), n(67, 20.5, 0.5), n(64, 21, 0.5), n(69, 21.5, 0.5),
        n(72, 22, 0.5), n(69, 22.5, 0.5), n(67, 23, 1),
        n(65, 24, 0.5), n(69, 24.5, 0.5), n(72, 25, 0.5), n(74, 25.5, 0.5),
        n(76, 26, 1), n(74, 27, 0.5), n(72, 27.5, 0.5),
        n(74, 28, 0.5), n(71, 28.5, 0.5), n(67, 29, 0.5), n(62, 29.5, 0.5),
        n(60, 30, 1.5), n(59, 31.5, 0.5),
      ] },
      { wave: 'sawtooth', vol: 0.06, pan: 0.2, notes: [
        n(69, 0, 0.4), n(69, 1, 0.4), n(69, 2, 0.4), n(69, 3, 0.4),
        n(69, 4, 0.4), n(69, 5, 0.4), n(69, 6, 0.4), n(67, 7, 0.4),
        n(69, 8, 0.4), n(69, 9, 0.4), n(69, 10, 0.4), n(69, 11, 0.4),
        n(72, 12, 0.4), n(70, 13, 0.4), n(69, 14, 0.8),
        n(72, 16, 0.4), n(72, 17, 0.4), n(72, 18, 0.4), n(72, 19, 0.4),
        n(72, 20, 0.4), n(72, 21, 0.4), n(72, 22, 0.4), n(71, 23, 0.4),
        n(74, 24, 0.4), n(74, 25, 0.4), n(72, 26, 0.4), n(71, 27, 0.4),
        n(69, 28, 0.4), n(67, 29, 0.4), n(64, 30, 1.5),
      ] },
    ],
    drums: {
      vol: 0.14,
      pattern: [
        ...bars([[0, 'k'], [0.5, 'h'], [1, 'h'], [1.5, 'h'], [2, 's'], [2.5, 'h'], [3, 'k'], [3.5, 'h']], 8),
        [14, 't'], [15, 't'], [30, 't'], [31, 't'],
      ] as [number, string][],
    },
    amb: { kind: 'wind', vol: 0.04 },
  },

  /* ---- 插叙：挽歌式钢琴感 —— 民众/指挥官段落 ---- */
  interlude: {
    bpm: 68, beats: 32,
    voices: [
      { wave: 'triangle', vol: 0.17, pan: -0.08, attack: 0.03, vib: 3, vibRate: 3, echo: 0.3, notes: [
        n(69, 0, 2), n(72, 2, 2), n(71, 4, 3), n(67, 7, 1),
        n(69, 8, 2), n(74, 10, 2), n(72, 12, 2), n(69, 14, 2),
        n(72, 16, 2), n(76, 18, 2), n(74, 20, 3), n(71, 23, 1),
        n(72, 24, 2), n(69, 26, 2), n(67, 28, 2), n(64, 30, 2),
      ] },
      { wave: 'sine', vol: 0.1, sub: true, notes: [
        n(45, 0, 4), n(40, 4, 3), n(43, 7, 1),
        n(45, 8, 4), n(38, 12, 4),
        n(41, 16, 4), n(45, 20, 3), n(43, 23, 1),
        n(40, 24, 4), n(40, 28, 4),
      ] },
      { wave: 'sawtooth', vol: 0.02, dual: true, detune: 10, notes: padV([Am, Ec, Dm, Am, Fm, Am, Ec, Ec], 4) },
      { wave: 'sine', vol: 0.04, pan: 0.3, echo: 0.55, notes: arpV([Am, Ec, Dm, Am, Fm, Am, Ec, Ec], 1, [0, 1, 2], 0, 1) },
    ],
  },

  /* ---- 破坏：682 主题 —— 沉重、碾压 ---- */
  rampage: {
    bpm: 128, beats: 32,
    voices: [
      { wave: 'square', vol: 0.17, sub: true, notes: driveBass([38, 38, 41, 38, 38, 43, 41, 38], [0, 0.75, 1.5, 2, 2.75, 3.5]) },
      { wave: 'sawtooth', vol: 0.1, pan: -0.1, echo: 0.2, notes: [
        n(38, 0, 0.5), n(38, 0.5, 0.5), n(38, 1, 0.5), n(41, 1.5, 0.5),
        n(38, 2, 0.5), n(38, 2.5, 0.5), n(43, 3, 0.5), n(41, 3.5, 0.5),
        n(38, 4, 0.5), n(38, 4.5, 0.5), n(38, 5, 0.5), n(41, 5.5, 0.5),
        n(38, 6, 0.5), n(36, 6.5, 0.5), n(34, 7, 1),
        n(38, 8, 0.5), n(38, 8.5, 0.5), n(38, 9, 0.5), n(41, 9.5, 0.5),
        n(43, 10, 0.5), n(43, 10.5, 0.5), n(45, 11, 1),
        n(41, 12, 0.5), n(38, 12.5, 0.5), n(36, 13, 0.5), n(34, 13.5, 0.5),
        n(33, 14, 2),
        n(38, 16, 0.5), n(38, 16.5, 0.5), n(38, 17, 0.5), n(41, 17.5, 0.5),
        n(45, 18, 0.5), n(43, 18.5, 0.5), n(41, 19, 0.5), n(43, 19.5, 0.5),
        n(46, 20, 0.5), n(46, 20.5, 0.5), n(46, 21, 0.5), n(45, 21.5, 0.5),
        n(43, 22, 0.5), n(41, 22.5, 0.5), n(38, 23, 1),
        n(50, 24, 0.5), n(48, 24.5, 0.5), n(46, 25, 0.5), n(45, 25.5, 0.5),
        n(43, 26, 0.5), n(41, 26.5, 0.5), n(40, 27, 0.5), n(41, 27.5, 0.5),
        n(42, 28, 0.5), n(43, 28.5, 0.5), n(45, 29, 0.5), n(46, 29.5, 0.5),
        n(50, 30, 0.75), n(45, 30.75, 0.5), n(38, 31, 1),
      ] },
      { wave: 'square', vol: 0.07, pan: 0.18, notes: [
        n(57, 0, 1), n(57, 1, 1), n(60, 2, 1), n(57, 3, 1),
        n(57, 4, 1), n(57, 5, 1), n(62, 6, 1), n(60, 7, 1),
        n(57, 8, 1), n(57, 9, 1), n(60, 10, 1), n(62, 11, 1),
        n(64, 12, 1), n(62, 13, 1), n(60, 14, 2),
        n(57, 16, 1), n(57, 17, 1), n(60, 18, 1), n(62, 19, 1),
        n(65, 20, 1), n(65, 21, 1), n(67, 22, 1), n(65, 23, 1),
        n(62, 24, 1), n(62, 25, 1), n(60, 26, 1), n(58, 27, 1),
        n(57, 28, 1), n(60, 29, 1), n(64, 30, 2),
      ] },
    ],
    drums: {
      vol: 0.16,
      pattern: [
        ...bars([[0, 'k'], [1.5, 'k'], [2, 'h'], [3, 'k'], [3.5, 'h']], 8),
        [0, 'c'], [16, 'c'], [13.5, 't'], [14, 't'], [15, 't'], [29.5, 't'], [30, 't'], [31, 't'],
      ] as [number, string][],
    },
  },

  /* ---- 游戏结束 ---- */
  gameover: {
    bpm: 70, beats: 32,
    voices: [
      { wave: 'square', vol: 0.1, pan: -0.08, vib: 4, vibRate: 3, echo: 0.35, notes: [
        n(69, 0, 1), n(72, 1, 1), n(76, 2, 2), n(74, 4, 1), n(71, 5, 1),
        n(67, 6, 2), n(64, 8, 3), n(69, 12, 3),
        n(71, 16, 1), n(69, 17, 1), n(67, 18, 2), n(64, 20, 1), n(62, 21, 1),
        n(60, 22, 2), n(57, 24, 3), n(52, 28, 3.5),
      ] },
      { wave: 'triangle', vol: 0.14, sub: true, notes: bassV([45, 41, 43, 40, 45, 41, 45, 40], 4, false) },
      { wave: 'sawtooth', vol: 0.02, dual: true, detune: 10, notes: padV([Am, Fm, Gc, Ec, Am, Fm, Am, Ec], 4) },
    ],
    amb: { kind: 'deep', vol: 0.04 },
  },
};

/* ============================================================
 * 引擎
 * ============================================================ */

interface AmbSession {
  src: AudioBufferSourceNode;
  lfo?: OscillatorNode;
  lfoGain?: GainNode;
  extraStops: (() => void)[];
}

interface PlaySession {
  trackId: string;
  track: Track;
  bus: GainNode;                       // 曲目总线（用于淡出）
  startedAt: number;
  cursors: { i: number; loop: number }[];
  dCursor: { i: number; loop: number };
  amb: AmbSession | null;
}

class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private musicG: GainNode | null = null;
  private sfxG: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoIn: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private cur: PlaySession | null = null;
  private stopping: PlaySession[] = [];
  private noiseBuf: AudioBuffer | null = null;

  ensure(): boolean {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      const ctx = this.ctx;
      // 母带：压缩器
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.knee.value = 22;
      this.comp.ratio.value = 8;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.2;
      this.comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.comp);
      this.musicG = ctx.createGain();
      this.sfxG = ctx.createGain();
      this.musicG.connect(this.master);
      this.sfxG.connect(this.master);
      // 回声总线（音乐混响）
      this.echoIn = ctx.createGain();
      this.echoIn.gain.value = 1;
      this.echoDelay = ctx.createDelay(1.2);
      this.echoDelay.delayTime.value = 0.29;
      const fb = ctx.createGain();
      fb.gain.value = 0.34;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 2400;
      this.echoIn.connect(this.echoDelay);
      this.echoDelay.connect(echoFilter);
      echoFilter.connect(fb);
      fb.connect(this.echoDelay);
      echoFilter.connect(this.musicG);
      this.applyVol();
      // 白噪声缓冲（2 秒，供鼓/音效/环境音共用）
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;   // 棕噪声化
        d[i] = w * 0.6 + last * 3.2;
      }
      return true;
    } catch { return false; }
  }

  applyVol() {
    if (!this.musicG || !this.sfxG) return;
    this.musicG.gain.value = CFG.music * 0.55;
    this.sfxG.gain.value = CFG.sfx;
  }

  play(id: string) {
    if (this.cur && this.cur.trackId === id) return;
    this.curId = id;
    if (!this.ensure() || !this.ctx) return;
    const track = TRACKS[id];
    if (!track) return;
    // 旧曲目淡出
    if (this.cur) this.fadeOutSession(this.cur, 0.4);
    this.cur = null;
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.18);
    bus.connect(this.musicG!);
    const session: PlaySession = {
      trackId: id, track, bus,
      startedAt: ctx.currentTime + 0.08,
      cursors: track.voices.map(() => ({ i: 0, loop: 0 })),
      dCursor: { i: 0, loop: 0 },
      amb: track.amb ? this.startAmb(track.amb, bus) : null,
    };
    this.cur = session;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 60);
    this.tick();
  }

  private curId: string | null = null;

  stop() {
    this.curId = null;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.cur) { this.fadeOutSession(this.cur, 0.3); this.cur = null; }
  }

  private fadeOutSession(s: PlaySession, dur: number) {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    try { s.bus.gain.cancelScheduledValues(now); } catch { /* ignore */ }
    s.bus.gain.setValueAtTime(s.bus.gain.value, now);
    s.bus.gain.linearRampToValueAtTime(0, now + dur);
    // 停环境音
    if (s.amb) {
      try { s.amb.src.stop(now + dur + 0.05); } catch { /* ignore */ }
      if (s.amb.lfo) { try { s.amb.lfo.stop(now + dur + 0.05); } catch { /* ignore */ } }
      for (const fn of s.amb.extraStops) { try { fn(); } catch { /* ignore */ } }
    }
    // 定时器到点后断开
    setTimeout(() => { try { s.bus.disconnect(); } catch { /* ignore */ } }, (dur + 0.4) * 1000);
    this.stopping.push(s);
    if (this.stopping.length > 6) this.stopping.shift();
  }

  /* 环境音层 */
  private startAmb(amb: AmbDef, bus: GainNode): AmbSession {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf!;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    g.gain.value = amb.vol;
    if (amb.kind === 'wind') {
      filter.type = 'lowpass'; filter.frequency.value = 480; filter.Q.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = amb.vol * 0.55;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      lfo.start();
      src.playbackRate.value = 0.7;
      src.connect(filter); filter.connect(g); g.connect(bus);
      src.start();
      return { src, lfo, lfoGain, extraStops: [] };
    }
    if (amb.kind === 'hum') {
      filter.type = 'lowpass'; filter.frequency.value = 160;
      src.connect(filter); filter.connect(g); g.connect(bus);
      // 附加 50Hz 变压器嗡鸣
      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = 50;
      const og = ctx.createGain(); og.gain.value = amb.vol * 0.8;
      o.connect(og); og.connect(bus);
      o.start();
      src.start();
      return { src, extraStops: [() => { try { o.stop(); } catch { /* ignore */ } }] };
    }
    if (amb.kind === 'deep') {
      filter.type = 'lowpass'; filter.frequency.value = 110;
      src.playbackRate.value = 0.4;
      src.connect(filter); filter.connect(g); g.connect(bus);
      src.start();
      return { src, extraStops: [] };
    }
    // static
    filter.type = 'highpass'; filter.frequency.value = 2400;
    src.connect(filter); filter.connect(g); g.connect(bus);
    src.start();
    return { src, extraStops: [] };
  }

  private tick() {
    const ctx = this.ctx;
    const s = this.cur;
    if (!ctx || !s) return;
    const track = s.track;
    const spb = 60 / track.bpm;
    const horizon = ctx.currentTime + 0.3;
    track.voices.forEach((v, vi) => {
      const c = s.cursors[vi];
      let guard = 0;
      while (guard++ < 400) {
        const note = v.notes[c.i];
        if (!note) break;
        const tAbs = s.startedAt + (c.loop * track.beats + note[1]) * spb;
        if (tAbs >= horizon) break;
        if (tAbs > ctx.currentTime - 0.05) {
          this.tone({
            wave: v.wave, freq: midiFreq(note[0]), at: tAbs,
            dur: note[2] * spb * (v.gate ?? 0.92), vol: v.vol,
            detune: v.detune, dual: v.dual, pan: v.pan, vib: v.vib, vibRate: v.vibRate,
            echo: v.echo, sub: v.sub, attack: v.attack, dest: s.bus,
          });
        }
        c.i++;
        if (c.i >= v.notes.length) { c.i = 0; c.loop++; }
      }
    });
    if (track.drums) {
      const pat = track.drums.pattern;
      let guard = 0;
      while (guard++ < 500) {
        const ev = pat[s.dCursor.i];
        if (!ev) break;
        const tAbs = s.startedAt + (s.dCursor.loop * track.beats + ev[0]) * spb;
        if (tAbs >= horizon) break;
        if (tAbs > ctx.currentTime - 0.05) {
          this.drum(ev[1] as DrumKind, tAbs, track.drums.vol, s.bus);
        }
        s.dCursor.i++;
        if (s.dCursor.i >= pat.length) { s.dCursor.i = 0; s.dCursor.loop++; }
      }
    }
  }

  /* ---------- 合成基元 ---------- */

  private tone(o: {
    wave: OscillatorType; freq: number; at: number; dur: number; vol: number;
    detune?: number; dual?: boolean; pan?: number; vib?: number; vibRate?: number;
    echo?: number; sub?: boolean; attack?: number; dest?: AudioNode;
  }) {
    const ctx = this.ctx!;
    const atk = o.attack ?? 0.012;
    const dest = o.dest ?? this.sfxG!;
    const out = ctx.createGain();
    // 包络（极短音直接斜坡，避免事件乱序爆音）
    if (o.dur <= atk + 0.025) {
      out.gain.setValueAtTime(0, o.at);
      out.gain.linearRampToValueAtTime(o.vol, o.at + o.dur * 0.55);
      out.gain.linearRampToValueAtTime(0.0001, o.at + o.dur);
    } else {
      out.gain.setValueAtTime(0, o.at);
      out.gain.linearRampToValueAtTime(o.vol, o.at + atk);
      const sus = Math.max(atk, o.dur - 0.05);
      out.gain.setValueAtTime(o.vol, o.at + sus);
      out.gain.linearRampToValueAtTime(0.0001, o.at + o.dur);
    }
    // 声像
    let node: AudioNode = out;
    if (o.pan !== undefined && o.pan !== 0) {
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (p) { p.pan.value = o.pan; out.connect(p); node = p; }
    }
    node.connect(dest);
    // 回声发送
    if (o.echo && this.echoIn) {
      const send = ctx.createGain();
      send.gain.value = o.echo * 0.5;
      node.connect(send);
      send.connect(this.echoIn);
    }
    const mkOsc = (detuneCents: number, mult: number, volK: number) => {
      const osc = ctx.createOscillator();
      osc.type = o.wave;
      osc.frequency.value = o.freq * mult;
      if (detuneCents) osc.detune.value = detuneCents;
      if (o.vib) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = o.vibRate || 4;
        const lg = ctx.createGain();
        lg.gain.value = o.vib;
        lfo.connect(lg); lg.connect(osc.detune);
        lfo.start(o.at); lfo.stop(o.at + o.dur + 0.05);
      }
      const og = ctx.createGain();
      og.gain.value = volK;
      osc.connect(og); og.connect(out);
      osc.start(o.at);
      osc.stop(o.at + o.dur + 0.03);
    };
    if (o.dual) {
      const d = o.detune || 10;
      mkOsc(-d / 2, 1, 0.6);
      mkOsc(d / 2, 1, 0.6);
    } else {
      mkOsc(o.detune || 0, 1, 1);
    }
    if (o.sub) mkOsc(0, 0.5, 0.55);   // 副低音（-12 半音）
  }

  private noise(at: number, dur: number, vol: number, filter: 'hp' | 'lp' | 'bp', freq: number, dest?: AudioNode) {
    const ctx = this.ctx!;
    if (!this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter === 'hp' ? 'highpass' : filter === 'lp' ? 'lowpass' : 'bandpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g);
    g.connect(dest ?? this.sfxG!);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  private drum(kind: DrumKind, at: number, vol: number, bus: GainNode) {
    const ctx = this.ctx!;
    if (kind === 'k') {
      // 底鼓：正弦下扫 + 高频瞬态
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(130, at);
      osc.frequency.exponentialRampToValueAtTime(36, at + 0.11);
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(g); g.connect(bus);
      osc.start(at); osc.stop(at + 0.18);
      this.noise(at, 0.012, vol * 0.24, 'hp', 3500, bus);
    } else if (kind === 's') {
      // 军鼓：带通噪声 + 短音头
      this.noise(at, 0.11, vol * 0.75, 'bp', 1900, bus);
      this.noise(at, 0.02, vol * 0.4, 'hp', 5000, bus);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = 210;
      g.gain.setValueAtTime(vol * 0.5, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
      osc.connect(g); g.connect(bus);
      osc.start(at); osc.stop(at + 0.09);
    } else if (kind === 'h') {
      this.noise(at, 0.03, vol * 0.34, 'hp', 8200, bus);
    } else if (kind === 'o') {
      this.noise(at, 0.09, vol * 0.3, 'hp', 7200, bus);
    } else if (kind === 't') {
      // 桶鼓
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, at);
      osc.frequency.exponentialRampToValueAtTime(95, at + 0.13);
      g.gain.setValueAtTime(vol * 0.8, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(g); g.connect(bus);
      osc.start(at); osc.stop(at + 0.18);
    } else {
      // 镲：长衰减高频噪声
      this.noise(at, 0.5, vol * 0.4, 'hp', 5200, bus);
      this.noise(at, 0.28, vol * 0.25, 'bp', 3000, bus);
    }
  }

  /* ---------- 天气环境声层（独立于曲目，跟随音乐音量） ---------- */
  private weatherSess: { kind: 'rain' | 'wind'; src: AudioBufferSourceNode; lfo?: OscillatorNode; g: GainNode } | null = null;

  setWeatherAmb(kind: 'rain' | 'wind' | null, vol = 1) {
    if (!this.ensure() || !this.ctx) return;
    const ctx = this.ctx;
    /* 同类型仅调音量 */
    if (this.weatherSess && kind && this.weatherSess.kind === kind) {
      const g = this.weatherSess.g.gain;
      try { g.cancelScheduledValues(ctx.currentTime); } catch { /* ignore */ }
      g.setValueAtTime(g.value, ctx.currentTime);
      g.linearRampToValueAtTime(this.weatherVol(kind, vol), ctx.currentTime + 0.4);
      return;
    }
    /* 淡出旧层 */
    if (this.weatherSess) {
      const old = this.weatherSess;
      this.weatherSess = null;
      try { old.g.gain.cancelScheduledValues(ctx.currentTime); } catch { /* ignore */ }
      old.g.gain.setValueAtTime(old.g.gain.value, ctx.currentTime);
      old.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.7);
      const stopAt = ctx.currentTime + 0.8;
      try { old.src.stop(stopAt); } catch { /* ignore */ }
      if (old.lfo) { try { old.lfo.stop(stopAt); } catch { /* ignore */ } }
      setTimeout(() => { try { old.g.disconnect(); } catch { /* ignore */ } }, 900);
    }
    if (!kind) return;
    /* 建立新层 */
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf!;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(this.weatherVol(kind, vol), ctx.currentTime + 0.9);
    let lfo: OscillatorNode | undefined;
    if (kind === 'rain') {
      filter.type = 'highpass';
      filter.frequency.value = 950;
      src.playbackRate.value = 1;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;
      src.playbackRate.value = 0.72;
      lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lg = ctx.createGain();
      lg.gain.value = this.weatherVol(kind, vol) * 0.5;
      lfo.connect(lg); lg.connect(g.gain);
      lfo.start();
    }
    src.connect(filter); filter.connect(g); g.connect(this.musicG!);
    src.start();
    this.weatherSess = { kind, src, lfo, g };
  }

  private weatherVol(kind: 'rain' | 'wind', vol: number): number {
    return (kind === 'rain' ? 0.045 : 0.075) * vol;
  }

  /* ---------- 音效 ---------- */
  sfx(name: string) {
    if (!this.ensure() || !this.ctx) return;
    const t = this.ctx.currentTime;
    const T = (wave: OscillatorType, freq: number, at: number, dur: number, vol: number) =>
      this.tone({ wave, freq, at, dur, vol });
    switch (name) {
      case 'blip': T('square', 620, t, 0.045, 0.06); break;
      case 'menu': T('square', 740, t, 0.05, 0.07); break;
      case 'confirm': T('square', 660, t, 0.06, 0.08); T('square', 990, t + 0.05, 0.07, 0.08); break;
      case 'cancel': T('square', 500, t, 0.05, 0.07); T('square', 330, t + 0.05, 0.07, 0.07); break;
      case 'deny': T('square', 180, t, 0.12, 0.1); T('square', 150, t + 0.1, 0.12, 0.1); break;
      case 'slash':
        this.noise(t, 0.16, 0.22, 'bp', 2600);
        this.noise(t, 0.06, 0.18, 'hp', 6000);
        T('sawtooth', 900, t, 0.1, 0.06);
        break;
      case 'crit':
        this.noise(t, 0.2, 0.24, 'bp', 3200);
        T('square', 1300, t, 0.07, 0.1); T('square', 1750, t + 0.06, 0.09, 0.1);
        T('sawtooth', 900, t, 0.12, 0.07);
        break;
      case 'hit': T('square', 220, t, 0.09, 0.16); this.noise(t, 0.08, 0.14, 'bp', 900); break;
      case 'hurt': T('sawtooth', 180, t, 0.22, 0.2); T('sawtooth', 120, t + 0.05, 0.2, 0.16); this.noise(t, 0.1, 0.1, 'hp', 3000); break;
      case 'heal': [523, 659, 784].forEach((f, i) => T('sine', f, t + i * 0.07, 0.12, 0.12)); break;
      case 'save': [880, 1108, 1318, 1760].forEach((f, i) => T('sine', f, t + i * 0.08, 0.16, 0.11)); break;
      case 'spare': [523, 659, 784, 1046].forEach((f, i) => T('square', f, t + i * 0.08, 0.14, 0.08)); T('sine', 1568, t + 0.34, 0.24, 0.08); break;
      case 'lvup': [523, 659, 784, 1046, 1318].forEach((f, i) => T('triangle', f, t + i * 0.07, 0.15, 0.12)); break;
      case 'filterOn': T('sine', 320, t, 0.25, 0.1); T('sine', 880, t + 0.1, 0.3, 0.1); break;
      case 'filterOff': T('sine', 880, t, 0.2, 0.08); T('sine', 320, t + 0.08, 0.22, 0.08); break;
      case 'dash': this.noise(t, 0.12, 0.15, 'hp', 3000); break;
      case 'boom':
        this.noise(t, 0.4, 0.3, 'lp', 400);
        T('sine', 70, t, 0.35, 0.28);
        this.noise(t, 0.15, 0.18, 'hp', 2500);
        break;
      case 'static': this.noise(t, 0.18, 0.18, 'hp', 1200); break;
      case 'shatter':
        this.noise(t, 0.3, 0.22, 'hp', 4000);
        T('square', 1400, t, 0.08, 0.1); T('square', 900, t + 0.08, 0.1, 0.1);
        T('square', 600, t + 0.16, 0.12, 0.08);
        break;
      case 'item': T('square', 880, t, 0.05, 0.1); T('square', 1174, t + 0.06, 0.08, 0.1); break;
      case 'warn': T('square', 220, t, 0.09, 0.14); T('square', 220, t + 0.12, 0.09, 0.14); break;
      case 'switch': T('square', 980, t, 0.04, 0.12); break;
      case 'encounter': T('square', 440, t, 0.06, 0.12); T('square', 440, t + 0.09, 0.06, 0.12); T('square', 587, t + 0.18, 0.1, 0.12); this.noise(t, 0.25, 0.08, 'hp', 2000); break;
      case 'chapter': T('triangle', 220, t, 0.6, 0.16); T('triangle', 330, t + 0.15, 0.6, 0.12); T('sine', 440, t + 0.3, 0.7, 0.08); break;
      case 'flee': [600, 500, 400, 300].forEach((f, i) => T('square', f, t + i * 0.06, 0.07, 0.09)); break;
      case 'lowhp': T('sine', 880, t, 0.1, 0.06); break;
      case 'thunder':
        /* 雷声：低频长轰 + 双层噪声 + 远端回响 */
        this.noise(t, 1.7, 0.3, 'lp', 240);
        this.noise(t + 0.1, 1.0, 0.17, 'lp', 520);
        this.noise(t + 0.5, 0.8, 0.08, 'lp', 180);
        T('sine', 54, t, 1.3, 0.26);
        T('sine', 41, t + 0.28, 1.5, 0.2);
        T('sine', 60, t + 0.9, 1.1, 0.09);
        break;
      default: break;
    }
  }
}

export const AudioSys = new AudioEngine();
export function playMusic(id: string) { AudioSys.play(id); }
export function stopMusic() { AudioSys.stop(); }
export function setWeatherAmb(kind: 'rain' | 'wind' | null, vol = 1) { AudioSys.setWeatherAmb(kind, vol); }
export function sfx(name: string) { AudioSys.sfx(name); }
