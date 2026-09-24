'use client';

/**
 * 程序化音频引擎 —— 全部使用 WebAudio 实时合成，无音频素材
 * 环境：风噪（棕噪声+低通）+ 低频嗡鸣（双振荡器）
 * 心跳：理智过低或凝视战时触发
 * 音效：点击 / 故障 / 静电 / 成功 / 失败 / 受击 / 打字
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private heartbeatTimer: number | null = null;
  private heartbeatRate = 0; // bpm, 0 = off
  private muted = false;
  private started = false;

  /** 必须在用户手势中调用 */
  start(): void {
    if (this.started || typeof window === 'undefined') return;
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.startAmbience();
      this.started = true;
    } catch {
      // 音频不可用则静默降级
    }
  }

  private makeNoiseBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // 棕噪声
      data[i] = last * 3.2;
    }
    return buf;
  }

  private startAmbience(): void {
    const ctx = this.ctx!;
    // 风噪
    this.noiseSource = ctx.createBufferSource();
    this.noiseSource.buffer = this.makeNoiseBuffer();
    this.noiseSource.loop = true;
    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'lowpass';
    this.noiseFilter.frequency.value = 420;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0.05;
    this.noiseSource.connect(this.noiseFilter).connect(this.noiseGain).connect(this.master!);
    this.noiseSource.start();
    // 低频嗡鸣
    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.value = 52;
    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = 'sine';
    this.droneOscB.frequency.value = 52.7; // 微失谐 -> 缓慢拍频
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.025;
    this.droneOscA.connect(this.droneGain);
    this.droneOscB.connect(this.droneGain);
    this.droneGain.connect(this.master!);
    this.droneOscA.start();
    this.droneOscB.start();
  }

  /** 静电噪声等级（收音机/闪烁者用）0~1 */
  setStatic(level: number): void {
    if (!this.ctx || !this.noiseGain || !this.noiseFilter) return;
    const t = this.ctx.currentTime;
    this.noiseGain.gain.setTargetAtTime(0.04 + level * 0.35, t, 0.15);
    this.noiseFilter.frequency.setTargetAtTime(420 + level * 4200, t, 0.15);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** 简易音效合成 */
  sfx(kind: 'click' | 'type' | 'glitch' | 'success' | 'fail' | 'damage' | 'unlock' | 'heartbeat' | 'throw'): void {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.connect(this.master);

    const osc = ctx.createOscillator();
    switch (kind) {
      case 'click':
        osc.type = 'square';
        osc.frequency.value = 880;
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.06);
        break;
      case 'type':
        osc.type = 'square';
        osc.frequency.value = 1400 + Math.random() * 600;
        g.gain.setValueAtTime(0.015, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.03);
        break;
      case 'glitch': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, t);
        osc.frequency.linearRampToValueAtTime(90 + Math.random() * 1200, t + 0.12);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.15);
        break;
      }
      case 'success':
        [523, 659, 784].forEach((f, i) => {
          const o = ctx.createOscillator();
          const gg = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          gg.gain.setValueAtTime(0.0001, t + i * 0.08);
          gg.gain.exponentialRampToValueAtTime(0.08, t + i * 0.08 + 0.03);
          gg.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.3);
          o.connect(gg).connect(this.master!);
          o.start(t + i * 0.08);
          o.stop(t + i * 0.08 + 0.35);
        });
        break;
      case 'fail':
      case 'damage':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(kind === 'damage' ? 160 : 220, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.3);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.4);
        break;
      case 'unlock':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.exponentialRampToValueAtTime(880, t + 0.18);
        g.gain.setValueAtTime(0.07, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.45);
        break;
      case 'throw':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, t);
        osc.frequency.exponentialRampToValueAtTime(200, t + 0.6);
        g.gain.setValueAtTime(0.1, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.75);
        break;
      case 'heartbeat': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(58, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.12);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.2);
        break;
      }
    }
  }

  /** 心跳循环（bpm=0 关闭） */
  setHeartbeat(bpm: number): void {
    if (typeof window === 'undefined') return;
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.heartbeatRate = bpm;
    if (bpm <= 0) return;
    const tick = () => {
      if (this.heartbeatRate <= 0 || !this.ctx) return;
      this.sfx('heartbeat');
      // 双响：咚-咚
      window.setTimeout(() => this.sfx('heartbeat'), 140);
    };
    tick();
    this.heartbeatTimer = window.setInterval(tick, 60000 / bpm);
  }

  /** 根据理智值自动调整环境氛围 */
  setSanityLevel(sanity: number): void {
    if (!this.ctx) return;
    // 低理智时嗡鸣加强、走音
    if (this.droneOscB && this.droneGain) {
      const detune = sanity < 35 ? 4.5 : sanity < 60 ? 2 : 0.7;
      this.droneOscB.frequency.setTargetAtTime(52 + detune, this.ctx.currentTime, 1.5);
      this.droneGain.gain.setTargetAtTime(sanity < 35 ? 0.05 : 0.025, this.ctx.currentTime, 1.5);
    }
    if (sanity < 22) {
      this.setHeartbeat(84);
    } else if (sanity < 45) {
      this.setHeartbeat(60);
    } else {
      this.setHeartbeat(0);
    }
  }
}

export const audioEngine = new AudioEngine();
