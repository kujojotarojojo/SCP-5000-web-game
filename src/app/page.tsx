'use client';

/**
 * SCP-5000：绝对排斥 —— 传说之下式像素 RPG
 * Canvas 640×480 · 整数缩放 · 键盘 + 触屏控制
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { mountGame, getEngine } from '@/game/engine';
import { Input, KeyName } from '@/game/core';

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 640;
    canvas.height = 480;
    mountGame(canvas);

    const onResize = () => {
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const pad = touch ? 190 : 24;
      const availW = window.innerWidth - 16;
      const availH = window.innerHeight - pad;
      let s = Math.min(availW / 640, availH / 480);
      if (s >= 1) s = Math.floor(s);
      s = Math.max(0.4, s);
      setScale(s);
      setIsTouch(touch);
    };
    const raf = requestAnimationFrame(onResize);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      getEngine()?.destroy();
    };
  }, []);

  const vk = useCallback((key: KeyName, down: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    Input.setVirtual(key, down);
    if (down) Input.attach();
  }, []);

  const btn = 'select-none touch-none flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/80 text-zinc-200 font-bold active:bg-amber-900/70 active:border-amber-600 shadow-lg';

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-start bg-[#04060a] text-zinc-200">
      {/* 顶部信息条 */}
      <div className="hidden md:flex w-full max-w-4xl items-center justify-between px-4 pt-3 pb-1">
        <span className="text-[13px] font-bold tracking-widest text-amber-500/90">
          SCP-5000 · 绝对排斥
        </span>
        <span className="text-[11px] text-zinc-500">
          方向键/WASD 移动 · Z 互动 · Shift 认知过滤 · C 菜单
        </span>
      </div>

      {/* 游戏画布 */}
      <div className="relative flex items-center justify-center" style={{ width: '100%' }}>
        <canvas
          ref={canvasRef}
          className="block"
          style={{
            width: 640 * scale,
            height: 480 * scale,
            imageRendering: 'pixelated',
            boxShadow: '0 0 60px rgba(216,164,58,0.08), 0 0 4px rgba(0,0,0,0.8)',
            background: '#020304',
            touchAction: 'none',
          }}
        />
      </div>

      {/* 触屏控制 */}
      {isTouch && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 pointer-events-none">
          {/* 方向键 */}
          <div className="pointer-events-auto grid grid-cols-3 grid-rows-3 gap-1" style={{ width: 168, height: 168 }}>
            <span />
            <button className={btn} onPointerDown={vk('up', true)} onPointerUp={vk('up', false)} onPointerLeave={vk('up', false)} onPointerCancel={vk('up', false)}>▲</button>
            <span />
            <button className={btn} onPointerDown={vk('left', true)} onPointerUp={vk('left', false)} onPointerLeave={vk('left', false)} onPointerCancel={vk('left', false)}>◀</button>
            <span />
            <button className={btn} onPointerDown={vk('right', true)} onPointerUp={vk('right', false)} onPointerLeave={vk('right', false)} onPointerCancel={vk('right', false)}>▶</button>
            <span />
            <button className={btn} onPointerDown={vk('down', true)} onPointerUp={vk('down', false)} onPointerLeave={vk('down', false)} onPointerCancel={vk('down', false)}>▼</button>
            <span />
          </div>

          {/* 动作键 */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                className={btn + ' !bg-cyan-900/60 !border-cyan-700 text-[11px]'}
                style={{ width: 52, height: 40 }}
                onPointerDown={vk('menu', true)} onPointerUp={vk('menu', false)} onPointerLeave={vk('menu', false)}
              >菜单</button>
              <button
                className={btn + ' !bg-sky-900/60 !border-sky-700 text-[11px]'}
                style={{ width: 52, height: 48 }}
                onPointerDown={vk('filter', true)} onPointerUp={vk('filter', false)} onPointerLeave={vk('filter', false)}
              >滤过</button>
            </div>
            <div className="flex flex-col gap-2">
              <button
                className={btn}
                style={{ width: 56, height: 48 }}
                onPointerDown={vk('cancel', true)} onPointerUp={vk('cancel', false)} onPointerLeave={vk('cancel', false)}
              >X</button>
              <button
                className={btn + ' !bg-amber-900/70 !border-amber-600 !text-amber-200'}
                style={{ width: 72, height: 72 }}
                onPointerDown={vk('confirm', true)} onPointerUp={vk('confirm', false)} onPointerLeave={vk('confirm', false)}
              >Z</button>
            </div>
          </div>
        </div>
      )}

      {/* 底部说明（桌面端） */}
      <footer className="mt-2 hidden md:block text-[11px] text-zinc-600 pb-3">
        基于 SCP Foundation 世界观 · 原作 SCP-5000 by Tanhony · CC BY-SA 3.0 · 战斗：战斗 / 行动 / 物品 / 仁慈
      </footer>
    </main>
  );
}
