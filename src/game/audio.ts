/* ============================================================
 * SCP-5000：绝对排斥 —— 程序化芯片音乐 & 音效引擎
 * （WebAudio，无任何外部素材；BGM 为可循环音轨，SFX 为合成音色）
 * ============================================================ */

import { CFG } from './core';

export interface Voice {
  wave: 'square' | 'triangle' | 'sawtooth' | 'sine';
  vol: number;
  notes: [number, number, number][];   // [midi, 起始拍, 时值拍]
  detune?: number;
}
export interface DrumVoice { vol: number; pattern: [number, string][]; } // [拍, 类型]
export interface Track {
  bpm: number;
  beats: number;
  voices: Voice[];
  drums?: DrumVoice;
}

/* ---------- 音符工具 ---------- */
const n = (m: number, s: number, d: number): [number, number, number] => [m, s, d];
const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/* ============================================================
 * 音轨数据（全部手写小调芯片乐）
 * ============================================================ */

const TRACKS: Record<string, Track> = {
  /* 标题：「为什么」主题 —— 缓慢、庄严 */
  title: {
    bpm: 82, beats: 16,
    voices: [
      { wave: 'square', vol: 0.16, notes: [
        n(76, 0, 1), n(72, 1, 1), n(69, 2, 2), n(67, 4, 1), n(69, 5, 1), n(72, 6, 2),
        n(76, 8, 1), n(74, 9, 1), n(72, 10, 1), n(69, 11, 1), n(71, 12, 2), n(67, 14, 2),
      ] },
      { wave: 'triangle', vol: 0.22, notes: [
        n(45, 0, 2), n(40, 2, 2), n(41, 4, 2), n(48, 6, 2),
        n(43, 8, 2), n(40, 10, 2), n(41, 12, 2), n(40, 14, 2),
      ] },
      { wave: 'sine', vol: 0.07, detune: 5, notes: [
        n(69, 0, 4), n(72, 4, 4), n(76, 8, 4), n(74, 12, 4),
      ] },
    ],
    drums: { vol: 0.1, pattern: [[0, 'k'], [4, 'k'], [8, 'k'], [12, 'k']] },
  },

  /* Site-06：压抑、机械、暗 */
  site06: {
    bpm: 104, beats: 16,
    voices: [
      { wave: 'square', vol: 0.1, notes: [
        n(62, 0, 0.5), n(65, 2, 0.5), n(64, 4, 0.5), n(62, 6, 0.5),
        n(65, 8, 0.5), n(67, 10, 0.5), n(65, 12, 0.5), n(64, 14, 0.5),
      ] },
      { wave: 'triangle', vol: 0.24, notes: [
        n(38, 0, 0.5), n(38, 0.5, 0.5), n(41, 1, 0.5), n(38, 1.5, 0.5),
        n(43, 2, 0.5), n(38, 2.5, 0.5), n(45, 3, 0.5), n(41, 3.5, 0.5),
        n(38, 4, 0.5), n(38, 4.5, 0.5), n(41, 5, 0.5), n(38, 5.5, 0.5),
        n(43, 6, 0.5), n(38, 6.5, 0.5), n(36, 7, 0.5), n(38, 7.5, 0.5),
        n(38, 8, 0.5), n(38, 8.5, 0.5), n(41, 9, 0.5), n(38, 9.5, 0.5),
        n(43, 10, 0.5), n(38, 10.5, 0.5), n(45, 11, 0.5), n(41, 11.5, 0.5),
        n(46, 12, 0.5), n(44, 12.5, 0.5), n(43, 13, 0.5), n(41, 13.5, 0.5),
        n(40, 14, 0.5), n(38, 14.5, 0.5), n(36, 15, 0.5), n(38, 15.5, 0.5),
      ] },
      { wave: 'sine', vol: 0.06, notes: [n(77, 4, 0.25), n(74, 12, 0.25)] },
    ],
    drums: { vol: 0.12, pattern: [[0, 'k'], [2, 'h'], [4, 'k'], [6, 'h'], [8, 'k'], [10, 'h'], [12, 'k'], [14, 'h'], [15, 'h']] },
  },

  /* 荒野：孤寂的公路 */
  wild: {
    bpm: 96, beats: 16,
    voices: [
      { wave: 'square', vol: 0.13, notes: [
        n(69, 0, 1), n(72, 1, 1), n(76, 2, 1.5), n(74, 3.5, 0.5),
        n(72, 4, 1), n(69, 5, 1), n(67, 6, 2), n(69, 8, 1),
        n(76, 9, 1), n(74, 10, 1), n(72, 11, 1), n(74, 12, 2), n(72, 14, 1), n(69, 15, 1),
      ] },
      { wave: 'triangle', vol: 0.22, notes: [
        n(45, 0, 4), n(41, 4, 4), n(48, 8, 4), n(43, 12, 4),
      ] },
      { wave: 'sine', vol: 0.05, notes: [n(57, 0, 4), n(53, 4, 4), n(60, 8, 4), n(55, 12, 4)] },
    ],
    drums: { vol: 0.08, pattern: [[0, 'k'], [4, 'k'], [8, 'k'], [12, 'k']] },
  },

  /* 绿水镇：死寂小镇的挽歌 */
  town: {
    bpm: 88, beats: 16,
    voices: [
      { wave: 'triangle', vol: 0.16, notes: [
        n(72, 0, 1.5), n(74, 1.5, 0.5), n(76, 2, 1), n(81, 3, 1),
        n(79, 4, 1.5), n(76, 5.5, 0.5), n(74, 6, 2),
        n(72, 8, 1.5), n(71, 9.5, 0.5), n(69, 10, 1), n(72, 11, 1),
        n(74, 12, 2), n(71, 14, 2),
      ] },
      { wave: 'sine', vol: 0.18, notes: [
        n(45, 0, 4), n(41, 4, 4), n(43, 8, 4), n(40, 12, 4),
      ] },
    ],
  },

  /* 安全屋（深夜）：微弱的暖光 */
  safehouse: {
    bpm: 80, beats: 16,
    voices: [
      { wave: 'sine', vol: 0.15, notes: [
        n(69, 0, 2), n(72, 2, 2), n(76, 4, 2), n(77, 6, 2),
        n(76, 8, 2), n(72, 10, 2), n(71, 12, 2), n(67, 14, 2),
      ] },
      { wave: 'triangle', vol: 0.12, notes: [
        n(45, 0, 4), n(48, 4, 4), n(41, 8, 4), n(43, 12, 4),
      ] },
    ],
  },

  /* Site-19：工业压迫 */
  s19: {
    bpm: 112, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.08, notes: [
        n(64, 0, 0.25), n(64, 0.5, 0.25), n(64, 1, 0.25), n(65, 2, 0.25), n(65, 2.5, 0.25),
        n(64, 4, 0.25), n(64, 4.5, 0.25), n(64, 5, 0.25), n(67, 6, 0.25), n(67, 6.5, 0.25),
        n(64, 8, 0.25), n(64, 8.5, 0.25), n(64, 9, 0.25), n(65, 10, 0.25), n(65, 10.5, 0.25),
        n(69, 12, 0.25), n(67, 12.5, 0.25), n(65, 13, 0.25), n(64, 13.5, 0.25), n(64, 14, 0.25), n(62, 14.5, 0.25),
      ] },
      { wave: 'square', vol: 0.2, notes: [
        n(40, 0, 0.5), n(40, 0.75, 0.25), n(40, 1.5, 0.25), n(40, 2, 0.5), n(40, 2.75, 0.25),
        n(43, 4, 0.5), n(43, 4.75, 0.25), n(43, 5.5, 0.25), n(43, 6, 0.5), n(43, 6.75, 0.25),
        n(40, 8, 0.5), n(40, 8.75, 0.25), n(40, 9.5, 0.25), n(40, 10, 0.5), n(40, 10.75, 0.25),
        n(45, 12, 0.5), n(45, 12.75, 0.25), n(44, 13.5, 0.25), n(43, 14, 0.5), n(41, 14.75, 0.25),
      ] },
    ],
    drums: { vol: 0.14, pattern: [[0, 'k'], [1, 'h'], [2, 'k'], [3, 'h'], [4, 'k'], [5, 'h'], [6, 'k'], [7, 'h'], [8, 'k'], [9, 'h'], [10, 'k'], [11, 'h'], [12, 'k'], [13, 'h'], [14, 's'], [15, 'h']] },
  },

  /* 战斗：驱动 */
  battle: {
    bpm: 148, beats: 16,
    voices: [
      { wave: 'square', vol: 0.15, notes: [
        n(76, 0, 0.5), n(79, 0.5, 0.5), n(83, 1, 0.5), n(79, 1.5, 0.5),
        n(76, 2, 0.5), n(79, 2.5, 0.5), n(83, 3, 0.5), n(84, 3.5, 0.5),
        n(74, 4, 0.5), n(77, 4.5, 0.5), n(81, 5, 0.5), n(77, 5.5, 0.5),
        n(74, 6, 0.5), n(77, 6.5, 0.5), n(81, 7, 0.5), n(82, 7.5, 0.5),
        n(72, 8, 0.5), n(76, 8.5, 0.5), n(79, 9, 0.5), n(76, 9.5, 0.5),
        n(72, 10, 0.5), n(76, 10.5, 0.5), n(79, 11, 0.5), n(81, 11.5, 0.5),
        n(71, 12, 0.5), n(74, 12.5, 0.5), n(79, 13, 0.5), n(78, 13.5, 0.5),
        n(76, 14, 0.5), n(74, 14.5, 0.5), n(71, 15, 0.5), n(74, 15.5, 0.5),
      ] },
      { wave: 'triangle', vol: 0.26, notes: [
        n(40, 0, 0.4), n(40, 0.5, 0.4), n(40, 1, 0.4), n(40, 1.5, 0.4),
        n(40, 2, 0.4), n(40, 2.5, 0.4), n(40, 3, 0.4), n(38, 3.5, 0.4),
        n(38, 4, 0.4), n(38, 4.5, 0.4), n(38, 5, 0.4), n(38, 5.5, 0.4),
        n(38, 6, 0.4), n(38, 6.5, 0.4), n(40, 7, 0.4), n(41, 7.5, 0.4),
        n(36, 8, 0.4), n(36, 8.5, 0.4), n(36, 9, 0.4), n(36, 9.5, 0.4),
        n(36, 10, 0.4), n(36, 10.5, 0.4), n(36, 11, 0.4), n(38, 11.5, 0.4),
        n(35, 12, 0.4), n(35, 12.5, 0.4), n(35, 13, 0.4), n(35, 13.5, 0.4),
        n(40, 14, 0.4), n(41, 14.5, 0.4), n(42, 15, 0.4), n(43, 15.5, 0.4),
      ] },
    ],
    drums: { vol: 0.16, pattern: [[0, 'k'], [0.5, 'h'], [1, 'k'], [1.5, 'h'], [2, 'k'], [2.5, 'h'], [3, 'k'], [3.5, 's'], [4, 'k'], [4.5, 'h'], [5, 'k'], [5.5, 'h'], [6, 'k'], [6.5, 'h'], [7, 's'], [7.5, 'h'], [8, 'k'], [8.5, 'h'], [9, 'k'], [9.5, 'h'], [10, 'k'], [10.5, 'h'], [11, 's'], [11.5, 'h'], [12, 'k'], [12.5, 'h'], [13, 'k'], [13.5, 'h'], [14, 's'], [15, 'h'], [15.5, 'h']] },
  },

  /* Boss：Sigma-66 / 强敌 */
  boss: {
    bpm: 156, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.1, notes: [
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
      ] },
      { wave: 'square', vol: 0.24, notes: [
        n(48, 0, 0.35), n(48, 0.5, 0.35), n(48, 1, 0.35), n(46, 1.5, 0.35),
        n(46, 2, 0.35), n(46, 2.5, 0.35), n(46, 3, 0.35), n(44, 3.5, 0.35),
        n(51, 4, 0.35), n(51, 4.5, 0.35), n(50, 5, 0.35), n(50, 5.5, 0.35),
        n(48, 6, 0.35), n(48, 6.5, 0.35), n(46, 7, 0.35), n(44, 7.5, 0.35),
        n(48, 8, 0.35), n(48, 8.5, 0.35), n(48, 9, 0.35), n(46, 9.5, 0.35),
        n(46, 10, 0.35), n(46, 10.5, 0.35), n(51, 11, 0.35), n(53, 11.5, 0.35),
        n(44, 12, 0.35), n(44, 12.5, 0.35), n(44, 13, 0.35), n(43, 13.5, 0.35),
        n(43, 14, 0.35), n(43, 14.5, 0.35), n(44, 15, 0.35), n(46, 15.5, 0.35),
      ] },
    ],
    drums: { vol: 0.18, pattern: [[0, 'k'], [0.5, 'h'], [1, 'k'], [1.5, 'h'], [2, 'k'], [2.5, 'h'], [3, 's'], [3.5, 'h'], [4, 'k'], [4.5, 'h'], [5, 'k'], [5.5, 'h'], [6, 'k'], [6.5, 's'], [7, 'k'], [7.5, 'h'], [8, 'k'], [8.5, 'h'], [9, 'k'], [9.5, 'h'], [10, 's'], [10.5, 'h'], [11, 'k'], [11.5, 'h'], [12, 'k'], [12.5, 's'], [13, 'k'], [13.5, 'h'], [14, 's'], [15, 'h'], [15.5, 'h']] },
  },

  /* 细长人影：不和谐持续音 */
  slender: {
    bpm: 60, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.05, notes: [n(45, 0, 8), n(46, 8, 8)] },
      { wave: 'sawtooth', vol: 0.05, detune: 8, notes: [n(57, 0, 8), n(58, 8, 8)] },
      { wave: 'sine', vol: 0.08, notes: [n(69, 0, 4), n(70, 4, 4), n(69, 8, 4), n(67, 12, 4)] },
      { wave: 'triangle', vol: 0.1, notes: [n(33, 0, 8), n(33, 8, 8)] },
    ],
  },

  /* 终章：庄严圣咏 */
  final: {
    bpm: 76, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.06, notes: [
        n(57, 0, 4), n(60, 4, 4), n(57, 8, 4), n(56, 12, 4),
      ] },
      { wave: 'sawtooth', vol: 0.06, detune: 6, notes: [
        n(64, 0, 4), n(65, 4, 4), n(64, 8, 4), n(62, 12, 4),
      ] },
      { wave: 'triangle', vol: 0.16, notes: [
        n(45, 0, 4), n(41, 4, 4), n(45, 8, 4), n(40, 12, 4),
      ] },
      { wave: 'square', vol: 0.06, notes: [
        n(72, 0, 2), n(74, 2, 2), n(76, 4, 2), n(77, 6, 2),
        n(76, 8, 2), n(74, 10, 2), n(72, 12, 2), n(71, 14, 2),
      ] },
    ],
  },

  /* 结局A：微光 */
  endA: {
    bpm: 84, beats: 16,
    voices: [
      { wave: 'square', vol: 0.12, notes: [
        n(72, 0, 1), n(76, 1, 1), n(79, 2, 2), n(77, 4, 1), n(76, 5, 1),
        n(74, 6, 2), n(72, 8, 1), n(74, 9, 1), n(76, 10, 2), n(72, 12, 4),
      ] },
      { wave: 'triangle', vol: 0.18, notes: [
        n(48, 0, 4), n(53, 4, 4), n(55, 8, 4), n(48, 12, 4),
      ] },
      { wave: 'sine', vol: 0.08, notes: [
        n(60, 0, 4), n(65, 4, 4), n(67, 8, 4), n(64, 12, 4),
      ] },
    ],
  },

  /* 结局B：寂静 */
  endB: {
    bpm: 56, beats: 16,
    voices: [
      { wave: 'sine', vol: 0.14, notes: [
        n(69, 0, 4), n(72, 4, 4), n(71, 8, 4), n(64, 12, 4),
      ] },
      { wave: 'triangle', vol: 0.14, notes: [
        n(45, 0, 4), n(41, 4, 4), n(43, 8, 4), n(40, 12, 4),
      ] },
    ],
  },

  /* 游戏结束 */
  /* 追逃：序章无护具潜行 —— 紧张、急促 */
  chase: {
    bpm: 138, beats: 16,
    voices: [
      { wave: 'square', vol: 0.1, notes: [
        n(62, 0, 0.5), n(65, 0.5, 0.5), n(62, 1, 0.5), n(67, 1.5, 0.5),
        n(65, 2, 0.5), n(62, 2.5, 0.5), n(60, 3, 1),
        n(62, 4, 0.5), n(65, 4.5, 0.5), n(62, 5, 0.5), n(67, 5.5, 0.5),
        n(70, 6, 0.5), n(67, 6.5, 0.5), n(65, 7, 1),
        n(62, 8, 0.5), n(65, 8.5, 0.5), n(62, 9, 0.5), n(65, 9.5, 0.5),
        n(67, 10, 0.5), n(70, 10.5, 0.5), n(72, 11, 1),
        n(70, 12, 0.5), n(67, 12.5, 0.5), n(65, 13, 0.5), n(62, 13.5, 0.5),
        n(60, 14, 2),
      ] },
      { wave: 'sawtooth', vol: 0.13, notes: [
        n(38, 0, 0.5), n(38, 1, 0.5), n(38, 2, 0.5), n(38, 3, 0.5),
        n(38, 4, 0.5), n(38, 5, 0.5), n(38, 6, 0.5), n(36, 7, 0.5),
        n(38, 8, 0.5), n(38, 9, 0.5), n(38, 10, 0.5), n(38, 11, 0.5),
        n(43, 12, 0.5), n(41, 13, 0.5), n(38, 14, 1.5),
      ] },
    ],
    drums: { vol: 0.14, pattern: [[0, 'k'], [1, 'h'], [2, 'k'], [3, 'h'], [4, 'k'], [5, 'h'], [6, 'k'], [7, 'h'], [8, 'k'], [9, 'h'], [10, 'k'], [11, 'h'], [12, 'k'], [13, 'h'], [14, 'k'], [15, 'h']] },
  },

  /* 插叙：挽歌式钢琴感 —— 民众/指挥官段落 */
  interlude: {
    bpm: 68, beats: 16,
    voices: [
      { wave: 'triangle', vol: 0.2, notes: [
        n(69, 0, 2), n(72, 2, 2), n(71, 4, 3), n(67, 7, 1),
        n(69, 8, 2), n(74, 10, 2), n(72, 12, 2), n(69, 14, 2),
      ] },
      { wave: 'sine', vol: 0.1, notes: [
        n(45, 0, 4), n(40, 4, 3), n(43, 7, 1),
        n(45, 8, 4), n(38, 12, 4),
      ] },
      { wave: 'sine', vol: 0.05, detune: 6, notes: [
        n(57, 0, 8), n(55, 8, 8),
      ] },
    ],
  },

  /* 破坏：682 主题 —— 沉重、碾压 */
  rampage: {
    bpm: 128, beats: 16,
    voices: [
      { wave: 'sawtooth', vol: 0.12, notes: [
        n(38, 0, 0.5), n(38, 0.5, 0.5), n(38, 1, 0.5), n(41, 1.5, 0.5),
        n(38, 2, 0.5), n(38, 2.5, 0.5), n(43, 3, 0.5), n(41, 3.5, 0.5),
        n(38, 4, 0.5), n(38, 4.5, 0.5), n(38, 5, 0.5), n(41, 5.5, 0.5),
        n(38, 6, 0.5), n(36, 6.5, 0.5), n(34, 7, 1),
        n(38, 8, 0.5), n(38, 8.5, 0.5), n(38, 9, 0.5), n(41, 9.5, 0.5),
        n(43, 10, 0.5), n(43, 10.5, 0.5), n(45, 11, 1),
        n(41, 12, 0.5), n(38, 12.5, 0.5), n(36, 13, 0.5), n(34, 13.5, 0.5),
        n(33, 14, 2),
      ] },
      { wave: 'square', vol: 0.08, notes: [
        n(57, 0, 1), n(57, 1, 1), n(60, 2, 1), n(57, 3, 1),
        n(57, 4, 1), n(57, 5, 1), n(62, 6, 1), n(60, 7, 1),
        n(57, 8, 1), n(57, 9, 1), n(60, 10, 1), n(62, 11, 1),
        n(64, 12, 1), n(62, 13, 1), n(60, 14, 2),
      ] },
    ],
    drums: { vol: 0.16, pattern: [[0, 'k'], [1.5, 'k'], [2, 'h'], [3, 'k'], [4, 'k'], [5.5, 'k'], [6, 'h'], [7, 'k'], [8, 'k'], [9.5, 'k'], [10, 'h'], [11, 'k'], [12, 'k'], [13.5, 'k'], [14, 'h'], [15, 'h']] },
  },

  gameover: {
    bpm: 70, beats: 16,
    voices: [
      { wave: 'square', vol: 0.1, notes: [
        n(69, 0, 1), n(72, 1, 1), n(76, 2, 2), n(74, 4, 1), n(71, 5, 1),
        n(67, 6, 2), n(64, 8, 4), n(69, 12, 4),
      ] },
      { wave: 'triangle', vol: 0.16, notes: [
        n(45, 0, 2), n(41, 2, 2), n(43, 4, 2), n(40, 6, 2), n(38, 8, 4), n(33, 12, 4),
      ] },
    ],
  },
};

/* ============================================================
 * 引擎
 * ============================================================ */

type DrumKind = 'k' | 'h' | 's';

class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicG: GainNode | null = null;
  private sfxG: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private curId: string | null = null;
  private startedAt = 0;
  private noiseBuf: AudioBuffer | null = null;
  private live: { stop: (t?: number) => void }[] = [];

  ensure(): boolean {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
      this.musicG = this.ctx.createGain();
      this.sfxG = this.ctx.createGain();
      this.musicG.connect(this.master);
      this.sfxG.connect(this.master);
      this.applyVol();
      // 白噪声缓冲
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch { return false; }
  }

  applyVol() {
    if (!this.musicG || !this.sfxG) return;
    this.musicG.gain.value = CFG.music * 0.55;
    this.sfxG.gain.value = CFG.sfx;
  }

  play(id: string) {
    if (this.curId === id) return;
    this.curId = id;
    if (!this.ensure() || !this.ctx) return;
    this.stopMusicNodes();
    const track = TRACKS[id];
    if (!track) return;
    this.startedAt = this.ctx.currentTime + 0.08;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 60);
    this.tick();
  }

  stop() {
    this.curId = null;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.stopMusicNodes();
  }

  private stopMusicNodes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.live) { try { v.stop(now); } catch { /* ignore */ } }
    this.live = [];
  }

  private tick() {
    const ctx = this.ctx;
    const track = this.curId ? TRACKS[this.curId] : null;
    if (!ctx || !track) return;
    const spb = 60 / track.bpm;
    const horizon = ctx.currentTime + 0.28;
    // 每个声部独立游标
    if (!(track as any)._cursors) {
      (track as any)._cursors = track.voices.map(() => ({ i: 0, loop: 0 }));
      (track as any)._dCursor = { i: 0, loop: 0 };
    }
    const cursors: { i: number; loop: number }[] = (track as any)._cursors;

    track.voices.forEach((v, vi) => {
      const c = cursors[vi];
      let guard = 0;
      while (guard++ < 200) {
        const note = v.notes[c.i];
        if (!note) break;
        const tAbs = this.startedAt + (c.loop * track.beats + note[1]) * spb;
        if (tAbs >= horizon) break;
        if (tAbs > ctx.currentTime - 0.05) {
          this.tone(v.wave, midiFreq(note[0]), tAbs, note[2] * spb * 0.92, v.vol, v.detune || 0, true);
        }
        c.i++;
        if (c.i >= v.notes.length) { c.i = 0; c.loop++; }
      }
    });

    if (track.drums) {
      const dc: { i: number; loop: number } = (track as any)._dCursor;
      const pat = track.drums.pattern;
      let guard = 0;
      while (guard++ < 300) {
        const ev = pat[dc.i];
        if (!ev) break;
        const tAbs = this.startedAt + (dc.loop * track.beats + ev[0]) * spb;
        if (tAbs >= horizon) break;
        if (tAbs > ctx.currentTime - 0.05) {
          this.drum(ev[1] as DrumKind, tAbs, track.drums.vol, true);
        }
        dc.i++;
        if (dc.i >= pat.length) { dc.i = 0; dc.loop++; }
      }
    }
  }

  /* ---------- 合成基元 ---------- */
  private tone(
    wave: OscillatorType, freq: number, at: number, dur: number,
    vol: number, detune = 0, music = false,
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    if (detune) osc.detune.value = detune;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.012);
    g.gain.setValueAtTime(vol, at + Math.max(0.012, dur - 0.05));
    g.gain.linearRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(music ? this.musicG! : this.sfxG!);
    osc.start(at);
    osc.stop(at + dur + 0.02);
    if (music) this.live.push({ stop: (t) => { try { osc.stop(t ?? ctx.currentTime); } catch { /* ignore */ } } });
  }

  private noise(at: number, dur: number, vol: number, filter: 'hp' | 'lp' | 'bp', freq: number, music = false) {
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
    g.connect(music ? this.musicG! : this.sfxG!);
    src.start(at);
    src.stop(at + dur + 0.02);
    if (music) this.live.push({ stop: (t) => { try { src.stop(t ?? ctx.currentTime); } catch { /* ignore */ } } });
  }

  private drum(kind: DrumKind, at: number, vol: number, music = false) {
    const ctx = this.ctx!;
    if (kind === 'k') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, at);
      osc.frequency.exponentialRampToValueAtTime(38, at + 0.1);
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      osc.connect(g); g.connect(this.musicG!);
      osc.start(at); osc.stop(at + 0.16);
      this.live.push({ stop: (t) => { try { osc.stop(t ?? ctx.currentTime); } catch { /* ignore */ } } });
    } else if (kind === 'h') {
      this.noise(at, 0.03, vol * 0.5, 'hp', 7000, music);
    } else {
      this.noise(at, 0.09, vol * 0.8, 'bp', 1800, music);
    }
  }

  /* ---------- 音效 ---------- */
  sfx(name: string) {
    if (!this.ensure() || !this.ctx) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'blip': this.tone('square', 620, t, 0.045, 0.06); break;
      case 'menu': this.tone('square', 740, t, 0.05, 0.07); break;
      case 'confirm': this.tone('square', 660, t, 0.06, 0.08); this.tone('square', 990, t + 0.05, 0.07, 0.08); break;
      case 'cancel': this.tone('square', 500, t, 0.05, 0.07); this.tone('square', 330, t + 0.05, 0.07, 0.07); break;
      case 'deny': this.tone('square', 180, t, 0.12, 0.1); this.tone('square', 150, t + 0.1, 0.12, 0.1); break;
      case 'slash': this.noise(t, 0.16, 0.22, 'bp', 2600); this.tone('sawtooth', 900, t, 0.1, 0.06); break;
      case 'hit': this.tone('square', 220, t, 0.09, 0.16); this.noise(t, 0.08, 0.14, 'bp', 900); break;
      case 'hurt': this.tone('sawtooth', 180, t, 0.22, 0.2); this.tone('sawtooth', 120, t + 0.05, 0.2, 0.16); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone('sine', f, t + i * 0.07, 0.12, 0.12)); break;
      case 'save': [880, 1108, 1318].forEach((f, i) => this.tone('sine', f, t + i * 0.09, 0.16, 0.12)); break;
      case 'spare': [523, 659, 784, 1046].forEach((f, i) => this.tone('square', f, t + i * 0.08, 0.14, 0.09)); break;
      case 'filterOn': this.tone('sine', 320, t, 0.25, 0.1); this.tone('sine', 880, t + 0.1, 0.3, 0.1); break;
      case 'filterOff': this.tone('sine', 880, t, 0.2, 0.08); this.tone('sine', 320, t + 0.08, 0.22, 0.08); break;
      case 'dash': this.noise(t, 0.12, 0.15, 'hp', 3000); break;
      case 'boom': this.noise(t, 0.4, 0.3, 'lp', 400); this.tone('sine', 70, t, 0.35, 0.28); break;
      case 'static': this.noise(t, 0.18, 0.18, 'hp', 1200); break;
      case 'shatter': this.noise(t, 0.3, 0.22, 'hp', 4000); this.tone('square', 1400, t, 0.08, 0.1); this.tone('square', 900, t + 0.08, 0.1, 0.1); break;
      case 'item': this.tone('square', 880, t, 0.05, 0.1); this.tone('square', 1174, t + 0.06, 0.08, 0.1); break;
      case 'warn': this.tone('square', 220, t, 0.09, 0.14); this.tone('square', 220, t + 0.12, 0.09, 0.14); break;
      case 'switch': this.tone('square', 980, t, 0.04, 0.12); break;
      case 'encounter': this.tone('square', 440, t, 0.06, 0.12); this.tone('square', 440, t + 0.09, 0.06, 0.12); this.tone('square', 587, t + 0.18, 0.1, 0.12); break;
      case 'chapter': this.tone('triangle', 220, t, 0.6, 0.16); this.tone('triangle', 330, t + 0.15, 0.6, 0.12); break;
      case 'flee': [600, 500, 400, 300].forEach((f, i) => this.tone('square', f, t + i * 0.06, 0.07, 0.09)); break;
      case 'lowhp': this.tone('sine', 880, t, 0.1, 0.06); break;
      default: break;
    }
  }
}

export const AudioSys = new AudioEngine();
export function playMusic(id: string) { AudioSys.play(id); }
export function stopMusic() { AudioSys.stop(); }
export function sfx(name: string) { AudioSys.sfx(name); }
