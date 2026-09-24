'use client';

import { useEffect, useRef, useState } from 'react';
import { MinigameSpec } from '@/lib/game/types';
import { audioEngine } from '@/lib/game/audio';
import { MiniShell } from './QteGame';

const GLYPHS = ['▲', '●', '■', '◆', '★', '✚', '✖', '⬟'];

interface RoundState {
  seq: number[];
  order: number[];
  phase: 'show' | 'input' | 'feedback';
  inputIdx: number;
}

function randomSeq(len: number): number[] {
  return Array.from({ length: len }, () => Math.floor(Math.random() * GLYPHS.length));
}

function makeRound(r: number): RoundState {
  return { seq: randomSeq(3 + r), order: [], phase: 'show', inputIdx: 0 };
}

/** 数据库破解：记忆并复现校验序列 */
export function HackGame({ spec, onFinish }: { spec: MinigameSpec; onFinish: (s: boolean) => void }) {
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(2);
  const [rs, setRs] = useState<RoundState>(() => makeRound(0));
  const [lastOk, setLastOk] = useState<boolean | null>(null);
  const finishedRef = useRef(false);

  // 展示 → 输入 阶段切换（异步定时器内更新状态）
  useEffect(() => {
    if (rs.phase !== 'show') return;
    const showMs = 1400 + rs.seq.length * 550 + 600;
    const t = window.setTimeout(() => {
      const needed = Array.from(new Set(rs.seq));
      const pool = [...needed];
      while (pool.length < Math.min(6, GLYPHS.length)) {
        const g = Math.floor(Math.random() * GLYPHS.length);
        if (!pool.includes(g)) pool.push(g);
      }
      setRs((prev) => (prev.phase === 'show' ? { ...prev, order: [...pool].sort(() => Math.random() - 0.5), phase: 'input' } : prev));
    }, showMs);
    return () => window.clearTimeout(t);
  }, [rs]);

  const tap = (g: number) => {
    if (rs.phase !== 'input' || finishedRef.current) return;
    const correct = rs.seq[rs.inputIdx] === g;
    if (!correct) {
      audioEngine.sfx('fail');
      const nl = lives - 1;
      setLives(nl);
      setLastOk(false);
      setRs((prev) => ({ ...prev, phase: 'feedback' }));
      window.setTimeout(() => {
        if (finishedRef.current) return;
        if (nl <= 0) {
          finishedRef.current = true;
          onFinish(false);
        } else {
          // 同轮重试：重新展示同一序列
          setRs((prev) => ({ ...prev, phase: 'show', inputIdx: 0 }));
        }
      }, 900);
      return;
    }
    audioEngine.sfx('click');
    const next = rs.inputIdx + 1;
    if (next >= rs.seq.length) {
      audioEngine.sfx('success');
      setLastOk(true);
      setRs((prev) => ({ ...prev, phase: 'feedback' }));
      window.setTimeout(() => {
        if (finishedRef.current) return;
        if (round >= 2) {
          finishedRef.current = true;
          onFinish(true);
        } else {
          const nr = round + 1;
          setRound(nr);
          setRs(makeRound(nr));
        }
      }, 900);
    } else {
      setRs((prev) => ({ ...prev, inputIdx: next }));
    }
  };

  const finished = round > 2 || lives <= 0;

  return (
    <MiniShell spec={spec} progress={`校验段 ${Math.min(round + 1, 3)}/3`} lives={lives}>
      {finished ? (
        <div className="text-center py-10 scp-mono text-[var(--scp-text-dim)]">结算中…</div>
      ) : (
        <div className="max-w-xl mx-auto py-6 space-y-8">
          {/* 序列展示区 */}
          <div className="min-h-[92px] flex items-center justify-center gap-3 md:gap-4 flex-wrap">
            {rs.phase === 'show' &&
              rs.seq.map((g, i) => (
                <span
                  key={i}
                  className="scp-terminal text-3xl md:text-4xl border border-[var(--scp-cyan)]/30 w-14 h-14 md:w-16 md:h-16 flex items-center justify-center bg-black/40"
                  style={{ animation: `scp-fade-up 0.4s ${i * 0.28}s both` }}
                >
                  {GLYPHS[g]}
                </span>
              ))}
            {rs.phase === 'input' && (
              <>
                {rs.seq.map((_, i) => (
                  <span
                    key={i}
                    className={`text-2xl md:text-3xl w-12 h-12 md:w-14 md:h-14 flex items-center justify-center border ${
                      i < rs.inputIdx
                        ? 'border-[var(--scp-cyan)]/60 text-[var(--scp-cyan)] bg-[var(--scp-cyan)]/10'
                        : i === rs.inputIdx
                          ? 'border-[var(--scp-amber)] text-[var(--scp-amber)] animate-pulse'
                          : 'border-white/10 text-white/15'
                    }`}
                  >
                    {i < rs.inputIdx ? '◈' : i === rs.inputIdx ? '?' : '·'}
                  </span>
                ))}
              </>
            )}
            {rs.phase === 'feedback' && (
              <span className={`scp-mono text-xl tracking-[0.3em] ${lastOk ? 'text-[var(--scp-cyan)]' : 'text-[var(--scp-red)]'}`}>
                {lastOk ? '◈ 校验通过' : '✕ 校验失败'}
              </span>
            )}
          </div>

          {/* 输入按钮 */}
          <div className="grid grid-cols-3 gap-3">
            {rs.order.map((g) => (
              <button
                key={g}
                disabled={rs.phase !== 'input'}
                onClick={() => tap(g)}
                className="scp-terminal text-2xl md:text-3xl h-16 md:h-20 border border-[var(--scp-cyan)]/25 bg-black/40 hover:border-[var(--scp-cyan)] hover:bg-[var(--scp-cyan)]/10 active:scale-95 transition-all disabled:opacity-25"
              >
                {GLYPHS[g]}
              </button>
            ))}
          </div>

          <div className="text-center text-xs text-[var(--scp-text-dim)]">
            {rs.phase === 'show' && '记忆校验序列…'}
            {rs.phase === 'input' && '按顺序复现序列'}
            {rs.phase === 'feedback' && '…'}
          </div>
        </div>
      )}
    </MiniShell>
  );
}
