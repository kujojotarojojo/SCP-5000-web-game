'use client';

import { useEffect, useRef, useState } from 'react';
import { MinigameSpec } from '@/lib/game/types';
import { audioEngine } from '@/lib/game/audio';
import { MiniShell } from './QteGame';
import { Slider } from '@/components/ui/slider';

/** 收音机调频小游戏：寻找隐藏频段，信号锁满即解码成功 */
export function RadioGame({ spec, onFinish }: { spec: MinigameSpec; onFinish: (s: boolean) => void }) {
  const [target] = useState(() => 91 + Math.random() * 14); // 91.0 ~ 105.0
  const [freq, setFreq] = useState(88.0);
  const [lockProgress, setLockProgress] = useState(0);
  const [timeLeft, setTimeLeft] = useState(75);
  const [locked, setLocked] = useState(false);
  const [, setTick] = useState(0); // 波形动画帧
  const finishedRef = useRef(false);
  const rafRef = useRef<number>(0);

  const diff = Math.abs(freq - target);
  const signal = Math.max(0, 1 - diff / 5.5);
  const inLockZone = diff <= 0.18;

  // 倒计时
  useEffect(() => {
    if (locked) return;
    const t = window.setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          window.clearInterval(t);
          if (!finishedRef.current) {
            finishedRef.current = true;
            onFinish(false);
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [locked, onFinish]);

  // 锁定进度 + 波形动画
  useEffect(() => {
    if (locked) return;
    let last = performance.now();
    let waveAccum = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      waveAccum += dt;
      if (waveAccum > 0.08) {
        waveAccum = 0;
        setTick((t) => t + 1);
      }
      setLockProgress((p) => {
        const np = inLockZone ? Math.min(1, p + dt * 0.4) : Math.max(0, p - dt * 0.55);
        if (np >= 1 && !finishedRef.current) {
          finishedRef.current = true;
          setLocked(true);
          audioEngine.sfx('unlock');
          audioEngine.setStatic(0.02);
          window.setTimeout(() => onFinish(true), 1400);
        }
        return np;
      });
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [inLockZone, locked, onFinish]);

  // 音频：静电噪声随信号变化
  useEffect(() => {
    audioEngine.setStatic(0.9 - signal * 0.85);
    return () => audioEngine.setStatic(0.04);
  }, [signal]);

  const freqLabel = freq.toFixed(1);

  return (
    <MiniShell spec={spec} progress={`${timeLeft}s`}>
      <div className="max-w-2xl mx-auto py-4 space-y-8">
        {/* 示波器 */}
        <div className="relative h-36 md:h-44 border border-[var(--scp-cyan)]/25 bg-black/50 overflow-hidden">
          {/* 噪声 */}
          <div
            className="absolute inset-0 scp-noise opacity-70"
            style={{ opacity: 0.15 + (1 - signal) * 0.6 }}
          />
          {/* 波形 */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
            {signal > 0.12 && (
              <path
                d={buildWavePath(signal, freq)}
                fill="none"
                stroke={inLockZone ? 'var(--scp-cyan)' : 'rgba(126,232,220,0.5)'}
                strokeWidth="1.6"
                style={{ filter: 'drop-shadow(0 0 4px rgba(126,232,220,0.6))' }}
              />
            )}
          </svg>
          {/* 锁定进度 */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/5">
            <div
              className="h-full bg-[var(--scp-amber)] transition-[width] duration-100"
              style={{ width: `${lockProgress * 100}%` }}
            />
          </div>
          {locked && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
              <span className="scp-mono text-[var(--scp-cyan)] tracking-[0.5em] text-lg animate-pulse">
                ◈ 信号锁定 ◈
              </span>
            </div>
          )}
        </div>

        {/* 频率显示 */}
        <div className="text-center">
          <div className="scp-mono text-4xl md:text-5xl text-[var(--scp-text)] tabular-nums" style={{ textShadow: '0 0 18px rgba(126,232,220,0.3)' }}>
            {freqLabel}
            <span className="text-sm text-[var(--scp-text-dim)] ml-2">MHz</span>
          </div>
          <div className="mt-2 text-[10px] scp-mono tracking-[0.3em] text-[var(--scp-text-dim)]">
            信号强度 {Array.from({ length: 10 }).map((_, i) => (Math.round(signal * 10) > i ? '▮' : '▯')).join('')}
          </div>
        </div>

        {/* 调谐旋钮 */}
        <div className="px-2 md:px-8">
          <Slider
            value={[freq]}
            min={88}
            max={108}
            step={0.1}
            onValueChange={(v) => setFreq(v[0])}
            disabled={locked}
            aria-label="调频旋钮"
          />
          <div className="flex justify-between mt-2 text-[9px] scp-mono text-[var(--scp-text-dim)]">
            <span>88.0</span>
            <span>94.0</span>
            <span>100.0</span>
            <span>108.0</span>
          </div>
        </div>

        <div className="text-center text-xs text-[var(--scp-text-dim)] leading-relaxed">
          示波器出现波形说明频率接近 · 让波形稳定并保持，信号条锁满即完成解码
        </div>
      </div>
    </MiniShell>
  );
}

/** 根据信号强度生成正弦波路径 */
function buildWavePath(signal: number, freq: number): string {
  const amplitude = 8 + signal * 38;
  const wavelength = 34 + (freq % 10) * 2.2;
  const phase = (Date.now() / (220 - signal * 180)) % 100;
  let d = 'M 0 60';
  for (let x = 0; x <= 400; x += 4) {
    const noise = (1 - signal) * (Math.random() - 0.5) * 26;
    const y = 60 - Math.sin((x / wavelength) + phase) * amplitude + noise;
    d += ` L ${x} ${y.toFixed(1)}`;
  }
  return d;
}
