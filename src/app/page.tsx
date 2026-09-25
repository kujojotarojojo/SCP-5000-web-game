'use client';

/**
 * SCP-5000：绝对排斥 —— 传说之下式像素 RPG
 * Canvas 640×480 · 整数/自适应缩放 · 全屏 · 键盘 + 触屏控制
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { mountGame, getEngine } from '@/game/engine';
import { Input, KeyName } from '@/game/core';

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [forceVk, setForceVk] = useState(false);   // 桌面端虚拟按键开关
  const [scale, setScale] = useState(1);
  const [fs, setFs] = useState(false);
  const [fsErr, setFsErr] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 640;
    canvas.height = 480;
    mountGame(canvas);

    const compute = () => {
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const inFs = !!document.fullscreenElement;
      setFs(inFs);
      let availW: number, availH: number;
      if (inFs) {
        availW = window.innerWidth - 8;
        // 桌面端全屏：底部保留按键说明条高度（修复全屏时说明被吞）
        const strip = touch ? 8 : 40;
        availH = window.innerHeight - strip;
      } else {
        const pad = touch ? 200 : 16;
        availW = window.innerWidth - 12;
        availH = window.innerHeight - pad;
      }
      let s = Math.min(availW / 640, availH / 480);
      if (!inFs && s >= 1) s = Math.floor(s);      // 窗口模式整数缩放
      else s = Math.max(0.4, Math.floor(s * 20) / 20);  // 全屏允许小数填充
      setScale(s);
      setIsTouch(touch);
    };
    const raf = requestAnimationFrame(compute);
    window.addEventListener('resize', compute);
    document.addEventListener('fullscreenchange', compute);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', compute);
      document.removeEventListener('fullscreenchange', compute);
      getEngine()?.destroy();
    };
  }, []);

  const toggleFs = useCallback(async () => {
    setFsErr('');
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await wrapRef.current?.requestFullscreen();
      }
    } catch {
      setFsErr('浏览器限制了网页全屏（可能位于内嵌框架中）。请尝试按 F11 使用浏览器原生全屏。');
      setTimeout(() => setFsErr(''), 5000);
    }
  }, []);

  // F 键切换全屏（不与游戏按键冲突）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        if (e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        toggleFs();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFs]);

  const focusCanvas = useCallback(() => {
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  const vk = useCallback((key: KeyName, down: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    Input.setVirtual(key, down);
    if (down) Input.attach();
  }, []);

  const btn = 'select-none touch-none flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/80 text-zinc-200 font-bold active:bg-amber-900/70 active:border-amber-600 shadow-lg';
  const showVk = isTouch || forceVk;

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-start bg-[#04060a] text-zinc-200" onPointerDown={focusCanvas}>
      {/* 顶部信息条（全屏时隐藏） */}
      {!fs && (
        <div className="hidden md:flex w-full max-w-4xl items-center justify-between px-4 pt-2.5 pb-1.5">
          <span className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500/80 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
            <span className="text-[13px] font-bold tracking-[0.2em] text-amber-500/90">
              SCP-5000 · 绝对排斥
            </span>
            <span className="text-[10px] tracking-widest text-zinc-600 border border-zinc-800 rounded px-1.5 py-px">WHY?</span>
          </span>
          <span className="flex items-center gap-3 text-[11px] text-zinc-500">
            <button
              className="px-2 py-0.5 rounded border border-zinc-700 hover:border-amber-600 hover:text-amber-400 transition-colors"
              onClick={() => setForceVk((v) => !v)}
            >{forceVk ? '关闭虚拟按键' : '虚拟按键'}</button>
            <span className="text-zinc-600">|</span>
            <span>方向键/WASD 移动 · Z 互动 · Shift 认知过滤 · C 菜单 · F 全屏</span>
          </span>
        </div>
      )}

      {/* 游戏包装层（全屏目标） */}
      <div
        ref={wrapRef}
        className={fs ? 'fixed inset-0 z-50 flex items-center justify-center bg-black' : 'relative flex items-center justify-center w-full'}
        style={fs ? { background: '#000' } : undefined}
      >
        <div className="relative">
          <canvas
            ref={canvasRef}
            tabIndex={0}
            className="block outline-none"
            style={{
              width: 640 * scale,
              height: 480 * scale,
              imageRendering: 'pixelated',
              boxShadow: fs ? 'none' : '0 0 60px rgba(216,164,58,0.08), 0 0 4px rgba(0,0,0,0.8)',
              background: '#020304',
              touchAction: 'none',
            }}
          />
          {/* 全屏按钮 */}
          <button
            className="absolute top-2 right-2 z-10 px-2.5 py-1 rounded-md border border-amber-900/60 bg-black/60 text-amber-500/80 text-xs font-bold hover:border-amber-500 hover:text-amber-300 transition-colors backdrop-blur-sm"
            onClick={toggleFs}
            title="全屏 (F)"
          >{fs ? '⤢ 退出全屏' : '⛶ 全屏'}</button>
        </div>

        {/* 全屏内的底部按键说明条（纤细半透明，置于全屏容器内才可见；桌面端） */}
        {fs && (
          <div className="absolute bottom-0 inset-x-0 z-40 hidden md:flex items-center justify-center gap-4 pb-1.5 pointer-events-none bg-gradient-to-t from-black/70 to-transparent">
            <span className="text-[11px] text-zinc-400/90 tracking-wide">
              方向键<span className="text-zinc-200">/</span>WASD 移动 · <span className="text-amber-500/90">Z</span> 互动 · <span className="text-zinc-200">X</span> 取消 · <span className="text-cyan-500/90">Shift</span> 认知过滤 · <span className="text-zinc-200">C</span> 菜单 · <span className="text-zinc-200">F</span> 退出全屏
            </span>
          </div>
        )}

        {/* 触屏/虚拟控制（全屏内显示） */}
        {showVk && (
          <div className={fs
            ? 'fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 pointer-events-none'
            : 'fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 pointer-events-none'}>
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
      </div>

      {/* 全屏失败提示 */}
      {fsErr && (
        <div className="mt-2 px-3 py-1.5 rounded border border-amber-700/60 bg-amber-950/40 text-amber-300 text-xs max-w-[600px] text-center">
          {fsErr}
        </div>
      )}

      {/* 底部说明（桌面端） */}
      {!fs && (
        <footer className="mt-2 hidden md:flex flex-col items-center gap-1 text-[11px] text-zinc-600 pb-3">
          <span>基于 SCP Foundation 世界观 · 原作 SCP-5000 by Tanhony · CC BY-SA 3.0 · 战斗：战斗 / 行动 / 物品 / 仁慈</span>
          <span className="text-zinc-700">若字母键(WASD/Z/X)无响应：请将输入法切换为英文(EN)状态，或点击游戏画面一次，或使用上方「虚拟按键」</span>
        </footer>
      )}
    </main>
  );
}
