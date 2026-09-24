'use client';

import { useEffect, useRef, useState } from 'react';
import { MinigameSpec } from '@/lib/game/types';
import { audioEngine } from '@/lib/game/audio';
import { MiniShell } from './QteGame';
import { useGame } from '@/lib/game/store';

interface GazeProps {
  spec: MinigameSpec;
  onFinish: (s: boolean) => void;
  unlockSeconds: number;
  drain: number; // 凝视时理智流失 /s
  recover: number; // 松开时理智恢复 /s
  approach: number; // 逼近速度 距离/s
  glitch: boolean; // 是否有强制眨眼事件
}

/** 闪烁者凝视战 —— 游戏的招牌压迫感玩法 */
export function GazeGame({ spec, onFinish, unlockSeconds, drain, recover, approach, glitch }: GazeProps) {
  const gameSanity = useGame((s) => s.sanity);
  const [ui, setUi] = useState({
    distance: 100,
    sanity: gameSanity,
    door: 0,
    gazing: false,
    blink: false,
    done: false,
    doneOk: false,
  });
  const stateRef = useRef({
    distance: 100,
    sanity: gameSanity,
    door: 0,
    gazing: false,
    blink: false,
    nextGlitch: 5 + Math.random() * 4,
    done: false,
  });
  const finishedRef = useRef(false);
  const rafRef = useRef(0);

  // 输入：凝视按钮 / 空格键
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        stateRef.current.gazing = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') stateRef.current.gazing = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // 主循环
  useEffect(() => {
    let last = performance.now();
    let renderAccum = 0;

    const loop = (now: number) => {
      const s = stateRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!s.done) {
        // 强制眨眼事件计时
        if (glitch) {
          s.nextGlitch -= dt;
          if (s.nextGlitch <= 0 && !s.blink) {
            s.blink = true;
            audioEngine.sfx('glitch');
            window.setTimeout(() => {
              stateRef.current.blink = false;
            }, 620);
            s.nextGlitch = 6 + Math.random() * 4.5;
          }
        }

        const effectiveGaze = s.gazing && !s.blink;
        if (effectiveGaze) {
          s.sanity = Math.max(0, s.sanity - drain * dt);
        } else {
          s.sanity = Math.min(100, s.sanity + recover * dt);
          s.distance = Math.max(0, s.distance - approach * dt);
        }
        s.door = Math.min(1, s.door + dt / unlockSeconds);

        // 失败判定
        if (s.distance <= 6) {
          s.done = true;
          finish(false);
        } else if (s.sanity <= 6) {
          s.done = true;
          finish(false);
        } else if (s.door >= 1) {
          s.done = true;
          finish(true);
        }
      }

      renderAccum += dt;
      if (renderAccum > 0.033) {
        renderAccum = 0;
        setUi((prev) => ({
          ...prev,
          distance: s.distance,
          sanity: s.sanity,
          door: s.door,
          gazing: s.gazing,
          blink: s.blink,
          done: s.done,
        }));
        // 音频反馈
        audioEngine.setHeartbeat(s.distance < 40 ? 110 : s.distance < 70 ? 80 : 0);
        audioEngine.setStatic(effectiveGaze(s) ? 0.06 : 0.12 + (1 - s.distance / 100) * 0.3);
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    function effectiveGaze(s: typeof stateRef.current) {
      return s.gazing && !s.blink;
    }

    function finish(ok: boolean) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      audioEngine.setStatic(0.04);
      audioEngine.setHeartbeat(0);
      setUi((p) => ({ ...p, done: true, doneOk: ok }));
      window.setTimeout(() => onFinish(ok), 1500);
    }

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafRef.current);
      audioEngine.setHeartbeat(0);
    };
  }, []);

  const prox = 1 - ui.distance / 100; // 0 远 → 1 贴脸
  const scale = 0.22 + prox * 1.35;
  const entityOpacity = 0.35 + prox * 0.65;

  return (
    <MiniShell
      spec={spec}
      progress={`舱门解锁 ${Math.round(ui.door * 100)}%`}
    >
      <div className="max-w-2xl mx-auto">
        {/* 战场 */}
        <div
          className={`relative h-[42vh] md:h-[46vh] border border-white/10 bg-black/60 overflow-hidden select-none ${
            ui.blink ? 'scp-shake' : ''
          }`}
          style={{
            boxShadow: prox > 0.75 ? 'inset 0 0 120px rgba(224,82,82,0.35)' : undefined,
          }}
        >
          {/* 走廊纵深 */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, rgba(4,7,10,0.2), rgba(20,8,10,0.75)), repeating-linear-gradient(to right, rgba(126,232,220,0.04) 0 2px, transparent 2px 64px)',
            }}
          />
          {/* 实体 */}
          <div
            className={`absolute left-1/2 bottom-0 -translate-x-1/2 origin-bottom transition-transform ${
              ui.gazing && !ui.blink ? 'scp-flicker-frozen' : 'scp-flicker'
            }`}
            style={{
              transform: `translateX(-50%) scale(${scale})`,
              opacity: entityOpacity,
              filter: `blur(${Math.max(0, (1 - prox) * 3.5)}px) drop-shadow(0 0 ${prox * 34}px rgba(224,82,82,${0.3 + prox * 0.5}))`,
            }}
          >
            {/* 闪烁者剪影：用 CSS 绘制的苍白人形 */}
            <div className="relative w-[120px] h-[240px] md:w-[150px] md:h-[300px]">
              <div className="absolute left-1/2 -translate-x-1/2 top-0 w-[54px] h-[64px] md:w-[66px] md:h-[76px] bg-[#d8d4c8] rounded-[48%]" />
              <div className="absolute left-1/2 -translate-x-1/2 top-[56px] md:top-[66px] w-[86px] h-[120px] md:w-[106px] md:h-[150px] bg-[#cfcabc] [clip-path:polygon(18%_0,82%_0,100%_28%,88%_100%,12%_100%,0_28%)]" />
              <div className="absolute left-[6px] md:left-[10px] top-[72px] w-[18px] h-[110px] md:w-[20px] md:h-[136px] bg-[#c4bfb0] rotate-[14deg] rounded-full" />
              <div className="absolute right-[6px] md:right-[10px] top-[72px] w-[18px] h-[110px] md:w-[20px] md:h-[136px] bg-[#c4bfb0] -rotate-[14deg] rounded-full" />
              {/* 面部裂缝 */}
              <div className="absolute left-1/2 -translate-x-1/2 top-[18px] w-[2px] h-[30px] bg-black/60" />
              <div className="absolute left-1/2 -translate-x-1/2 top-[26px] w-[22px] h-[2px] bg-black/50 rotate-12" />
            </div>
          </div>

          {/* 眨眼遮罩 */}
          {ui.blink && (
            <div className="absolute inset-0 bg-black/85 flex items-center justify-center z-20">
              <span className="scp-mono text-[var(--scp-red)] tracking-[0.5em] text-lg scp-glitch-text">眨 眼</span>
            </div>
          )}

          {/* 状态浮层 */}
          <div className="absolute top-3 left-3 right-3 flex justify-between items-start gap-2 z-10">
            <div className="scp-mono text-[10px] tracking-[0.25em] px-2 py-1 bg-black/60 border border-white/10">
              <span className="text-[var(--scp-text-dim)]">距离 </span>
              <span className={prox > 0.75 ? 'text-[var(--scp-red)]' : 'text-[var(--scp-cyan)]'}>
                {Math.max(0, Math.round(ui.distance))}m
              </span>
            </div>
            <div
              className={`scp-mono text-[10px] tracking-[0.25em] px-2 py-1 bg-black/60 border ${
                ui.gazing && !ui.blink
                  ? 'border-[var(--scp-cyan)] text-[var(--scp-cyan)] animate-pulse'
                  : 'border-white/10 text-[var(--scp-text-dim)]'
              }`}
            >
              {ui.blink ? '被迫眨眼!' : ui.gazing ? '◈ 凝视中 · 它被冻结' : '它正在逼近'}
            </div>
          </div>

          {/* 完成遮罩 */}
          {ui.done && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70">
              <span
                className={`scp-mono tracking-[0.5em] text-lg ${
                  ui.doneOk ? 'text-[var(--scp-cyan)]' : 'text-[var(--scp-red)] scp-glitch-text'
                }`}
              >
                {ui.doneOk ? '◈ 舱门解锁 ◈' : '✕ 它抓住了你 ✕'}
              </span>
            </div>
          )}
        </div>

        {/* 仪表区 */}
        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-[10px] scp-mono text-[var(--scp-text-dim)] mb-1.5">
              <span>理智指数</span>
              <span className={ui.sanity < 30 ? 'text-[var(--scp-red)]' : ''}>{Math.round(ui.sanity)}</span>
            </div>
            <div className="h-2 bg-black/70 border border-white/5">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${ui.sanity}%`,
                  background: ui.sanity < 30 ? 'var(--scp-red)' : ui.sanity < 60 ? 'var(--scp-amber)' : '#8fb996',
                }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[10px] scp-mono text-[var(--scp-text-dim)] mb-1.5">
              <span>舱门解锁进度</span>
              <span className="text-[var(--scp-cyan)]">{Math.round(ui.door * 100)}%</span>
            </div>
            <div className="h-2 bg-black/70 border border-white/5">
              <div
                className="h-full bg-[var(--scp-cyan)] transition-[width] duration-75"
                style={{ width: `${ui.door * 100}%`, boxShadow: '0 0 10px rgba(126,232,220,0.5)' }}
              />
            </div>
          </div>
        </div>

        {/* 凝视按钮 */}
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            stateRef.current.gazing = true;
          }}
          onPointerUp={() => (stateRef.current.gazing = false)}
          onPointerLeave={() => (stateRef.current.gazing = false)}
          onPointerCancel={() => (stateRef.current.gazing = false)}
          disabled={ui.done}
          className={`mt-6 w-full py-6 md:py-7 border-2 text-base md:text-lg tracking-[0.6em] scp-mono transition-all select-none touch-none ${
            ui.done
              ? 'opacity-30 border-white/10 text-[var(--scp-text-dim)]'
              : ui.gazing
                ? 'border-[var(--scp-cyan)] text-[var(--scp-cyan)] bg-[var(--scp-cyan)]/15 shadow-[0_0_36px_rgba(126,232,220,0.35)] scale-[0.985]'
                : 'border-[var(--scp-red)]/60 text-[var(--scp-red)] hover:bg-[var(--scp-red)]/10 scp-breathe'
          }`}
        >
          按 住 凝 视
        </button>
        <div className="mt-3 text-center text-[11px] text-[var(--scp-text-dim)]">
          按住按钮或【空格键】凝视 · 凝视冻结它但消耗理智 · 松开恢复理智但它会逼近 · 坚持到舱门解锁
        </div>
      </div>
    </MiniShell>
  );
}
