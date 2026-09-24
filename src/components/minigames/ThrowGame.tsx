'use client';

import { useEffect, useRef, useState } from 'react';
import { MinigameSpec } from '@/lib/game/types';
import { audioEngine } from '@/lib/game/audio';
import { MiniShell } from './QteGame';

/** 终局投掷：时机条 3 次机会 */
export function ThrowGame({ spec, onFinish }: { spec: MinigameSpec; onFinish: (s: boolean) => void }) {
  const [attempt, setAttempt] = useState(0);
  const [hits, setHits] = useState(0);
  const [pos, setPos] = useState(0);
  const [running, setRunning] = useState(true);
  const [flash, setFlash] = useState<'hit' | 'miss' | null>(null);
  const stateRef = useRef({ pos: 0, dir: 1, speed: 62, running: true });
  const finishedRef = useRef(false);
  const rafRef = useRef(0);

  // 速度随次数提升，判定区间收窄
  const speed = 62 + attempt * 26; // %/s
  const zoneStart = 42 - attempt * 6;
  const zoneEnd = 58 + attempt * 6;

  // 主循环：仅启动一次，参数从 stateRef 读取
  useEffect(() => {
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      if (s.running) {
        s.pos += s.dir * s.speed * dt;
        if (s.pos >= 100) {
          s.pos = 100;
          s.dir = -1;
        } else if (s.pos <= 0) {
          s.pos = 0;
          s.dir = 1;
        }
        setPos(s.pos);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const strike = () => {
    if (!stateRef.current.running || finishedRef.current) return;
    stateRef.current.running = false;
    setRunning(false);
    const hit = pos >= zoneStart && pos <= zoneEnd;
    setFlash(hit ? 'hit' : 'miss');
    audioEngine.sfx(hit ? 'success' : 'fail');
    const newHits = hits + (hit ? 1 : 0);
    setHits(newHits);

    window.setTimeout(() => {
      if (finishedRef.current) return;
      if (attempt >= 2) {
        // 三次结束
        finishedRef.current = true;
        audioEngine.sfx('throw');
        onFinish(newHits >= 2);
      } else {
        // 下一轮：在异步回调中重置
        const nextAttempt = attempt + 1;
        setFlash(null);
        setAttempt(nextAttempt);
        stateRef.current = { pos: 0, dir: 1, speed: 62 + nextAttempt * 26, running: true };
        setPos(0);
        setRunning(true);
      }
    }, 1100);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        strike();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pos, attempt, hits]);

  return (
    <MiniShell spec={spec} progress={`出手 ${Math.min(attempt + 1, 3)}/3`} lives={3 - attempt - 1}>
      <div className="max-w-2xl mx-auto py-8 space-y-10">
        {/* 时机条 */}
        <div className="relative h-16 md:h-20 border border-[var(--scp-cyan)]/25 bg-black/60 overflow-hidden">
          {/* 判定区 */}
          <div
            className="absolute top-0 bottom-0 bg-[var(--scp-cyan)]/20 border-x-2 border-[var(--scp-cyan)] scp-hatch"
            style={{ left: `${zoneStart}%`, width: `${zoneEnd - zoneStart}%` }}
          />
          {/* 游标 */}
          <div
            className="absolute top-0 bottom-0 w-[3px] bg-[var(--scp-amber)] shadow-[0_0_14px_var(--scp-amber)]"
            style={{ left: `${pos}%` }}
          />
          {/* 命中闪光 */}
          {flash && (
            <div
              className={`absolute inset-0 flex items-center justify-center scp-mono tracking-[0.4em] text-sm ${
                flash === 'hit' ? 'text-[var(--scp-cyan)]' : 'text-[var(--scp-red)]'
              }`}
            >
              {flash === 'hit' ? '◈ 落点精准' : '✕ 出手偏差'}
            </div>
          )}
        </div>

        {/* 出手按钮 */}
        <button
          onClick={strike}
          disabled={!running}
          className={`w-full py-8 border-2 text-xl tracking-[0.8em] scp-mono transition-all ${
            running
              ? 'border-[var(--scp-amber)]/70 text-[var(--scp-amber)] hover:bg-[var(--scp-amber)]/10 scp-breathe'
              : 'opacity-30 border-white/10 text-[var(--scp-text-dim)]'
          }`}
        >
          出 手
        </button>

        <div className="text-center text-xs text-[var(--scp-text-dim)] leading-relaxed">
          在游标经过高亮区间时按下按钮或【空格】· 三次出手，至少两次精准，公文包才能坠入深渊正中
          <br />
          <span className="text-[var(--scp-amber)]/70">你知道自己只有一次真正的机会。手不要抖。</span>
        </div>
      </div>
    </MiniShell>
  );
}
