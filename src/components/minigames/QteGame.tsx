'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MinigameSpec } from '@/lib/game/types';
import { audioEngine } from '@/lib/game/audio';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

const ICONS: Record<Dir, React.ReactNode> = {
  up: <ChevronUp className="w-9 h-9" />,
  down: <ChevronDown className="w-9 h-9" />,
  left: <ChevronLeft className="w-9 h-9" />,
  right: <ChevronRight className="w-9 h-9" />,
};

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

/** 穿戴锁定 / 深井攀爬 QTE */
export function QteGame({
  spec,
  onFinish,
  rounds,
  lives: initialLives,
  timeLimit,
}: {
  spec: MinigameSpec;
  onFinish: (s: boolean) => void;
  rounds: number;
  lives: number;
  timeLimit: number;
}) {
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(initialLives);
  const [target, setTarget] = useState<Dir>(() => DIRS[Math.floor(Math.random() * 4)]);
  const [phase, setPhase] = useState<'ready' | 'input' | 'feedback'>('ready');
  const [feedback, setFeedback] = useState<'hit' | 'miss' | null>(null);
  const [timeLeft, setTimeLeft] = useState(1);
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  const settle = useCallback(
    (hit: boolean) => {
      cancelAnimationFrame(rafRef.current);
      setPhase('feedback');
      setFeedback(hit ? 'hit' : 'miss');
      audioEngine.sfx(hit ? 'success' : 'fail');
      const t = window.setTimeout(() => {
        if (finishedRef.current) return;
        if (hit) {
          if (round + 1 >= rounds) {
            finishedRef.current = true;
            onFinish(true);
          } else {
            const next = round + 1;
            setRound(next);
            setTarget(DIRS[Math.floor(Math.random() * 4)]);
            setFeedback(null);
            setTimeLeft(1);
            setPhase('ready');
          }
        } else {
          const nl = lives - 1;
          setLives(nl);
          if (nl <= 0) {
            finishedRef.current = true;
            onFinish(false);
          } else {
            const next = round + 1;
            setRound(next);
            setTarget(DIRS[Math.floor(Math.random() * 4)]);
            setFeedback(null);
            setTimeLeft(1);
            setPhase('ready');
          }
        }
      }, 700);
      timerRef.current = t;
    },
    [lives, onFinish, round, rounds]
  );

  const handleInput = useCallback(
    (dir: Dir | null) => {
      if (phase !== 'input' || finishedRef.current) return;
      settle(dir === target);
    },
    [phase, settle, target]
  );

  // 回合推进：输入阶段计时
  useEffect(() => {
    if (round >= rounds || lives <= 0) return;
    const prep = window.setTimeout(() => {
      setPhase('input');
      startRef.current = performance.now();
      const limit = timeLimit - round * 120;
      const loop = () => {
        const elapsed = performance.now() - startRef.current;
        const left = Math.max(0, 1 - elapsed / limit);
        setTimeLeft(left);
        if (left <= 0) {
          handleInput(null);
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    }, 850);
    return () => {
      window.clearTimeout(prep);
      cancelAnimationFrame(rafRef.current);
    };
  }, [round, handleInput]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      cancelAnimationFrame(rafRef.current);
    },
    []
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = KEYS[e.key];
      if (d) {
        e.preventDefault();
        handleInput(d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleInput]);

  const done = round >= rounds || lives <= 0;

  return (
    <MiniShell
      spec={spec}
      progress={`锁定 ${Math.min(round + (phase === 'feedback' && feedback === 'hit' ? 1 : 0), rounds)}/${rounds}`}
      lives={lives}
    >
      <div className="flex flex-col items-center gap-8 py-6">
        {/* 计时环 + 指令 */}
        <div className="relative w-40 h-40 md:w-48 md:h-48 flex items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3" />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              stroke={timeLeft > 0.35 ? 'var(--scp-cyan)' : 'var(--scp-red)'}
              strokeWidth="3"
              strokeDasharray={289}
              strokeDashoffset={289 * (1 - timeLeft)}
              style={{ transition: 'stroke-dashoffset 0.08s linear' }}
            />
          </svg>
          <div
            className={`text-[var(--scp-cyan)] ${phase === 'input' ? 'animate-pulse' : 'opacity-30'}`}
            style={{ transform: phase === 'feedback' ? 'scale(1.25)' : 'scale(1)', transition: 'transform 0.2s' }}
          >
            {ICONS[target]}
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="grid grid-cols-3 gap-2.5">
          <div />
          <QteBtn dir="up" onHit={handleInput} disabled={phase !== 'input'} active={phase === 'input' && target === 'up'} />
          <div />
          <QteBtn dir="left" onHit={handleInput} disabled={phase !== 'input'} active={phase === 'input' && target === 'left'} />
          <QteBtn dir="down" onHit={handleInput} disabled={phase !== 'input'} active={phase === 'input' && target === 'down'} />
          <QteBtn dir="right" onHit={handleInput} disabled={phase !== 'input'} active={phase === 'input' && target === 'right'} />
        </div>

        <div className="text-xs text-[var(--scp-text-dim)] scp-mono tracking-widest">
          {phase === 'ready' && '准备…'}
          {phase === 'input' && '按下方向键 / 点击对应按钮'}
          {phase === 'feedback' && (
            <span className={feedback === 'hit' ? 'text-[var(--scp-cyan)]' : 'text-[var(--scp-red)]'}>
              {feedback === 'hit' ? '◈ 锁定成功' : '✕ 锁定失败'}
            </span>
          )}
          {done && '结算中…'}
        </div>
      </div>
    </MiniShell>
  );
}

function QteBtn({
  dir,
  onHit,
  disabled,
  active,
}: {
  dir: Dir;
  onHit: (d: Dir) => void;
  disabled: boolean;
  active: boolean;
}) {
  return (
    <button
      disabled={disabled}
      onPointerDown={() => onHit(dir)}
      className={`w-16 h-16 md:w-[72px] md:h-[72px] flex items-center justify-center border transition-all ${
        active
          ? 'border-[var(--scp-cyan)] text-[var(--scp-cyan)] bg-[var(--scp-cyan)]/10 shadow-[0_0_18px_rgba(126,232,220,0.3)]'
          : 'border-white/15 text-[var(--scp-text-dim)]'
      } ${disabled ? 'opacity-40' : 'hover:border-[var(--scp-cyan)]/70 hover:text-[var(--scp-cyan)] active:scale-95'}`}
    >
      {ICONS[dir]}
    </button>
  );
}

/** 小游戏通用外壳 */
export function MiniShell({
  spec,
  progress,
  lives,
  children,
}: {
  spec: MinigameSpec;
  progress?: string;
  lives?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[70] bg-[#04070a]/95 backdrop-blur-md flex flex-col">
      <div className="shrink-0 px-5 md:px-8 pt-5 pb-4 border-b border-white/5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div>
            <div className="scp-mono text-[var(--scp-amber)] text-[10px] tracking-[0.4em] mb-1">◈ 护具交互程序</div>
            <h3 className="text-[var(--scp-text)] text-lg font-light tracking-[0.2em]">{spec.title}</h3>
          </div>
          <div className="text-right">
            {progress && <div className="scp-mono text-xs text-[var(--scp-cyan)]">{progress}</div>}
            {lives !== undefined && (
              <div className="mt-1 flex gap-1 justify-end">
                {Array.from({ length: Math.max(lives, 0) }).map((_, i) => (
                  <span key={i} className="w-2 h-2 bg-[var(--scp-red)] shadow-[0_0_6px_var(--scp-red)]" />
                ))}
              </div>
            )}
          </div>
        </div>
        <p className="max-w-3xl mx-auto mt-2 text-[11px] md:text-xs text-[var(--scp-text-dim)] leading-relaxed">{spec.desc}</p>
      </div>
      <div className="flex-1 overflow-y-auto scp-scrollbar px-4 md:px-8 py-4">{children}</div>
    </div>
  );
}
