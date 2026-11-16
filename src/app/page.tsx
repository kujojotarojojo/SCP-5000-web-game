'use client';

/**
 * SCP-5000：绝对排斥 —— 传说之下式像素 RPG
 * 主页 v3：收容监视器美学 · 实测容器自适应缩放 · 键盘 + 触屏控制
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { mountGame, getEngine } from '@/game/engine';
import { Input, KeyName, loadCfg, CFG, saveCfg } from '@/game/core';
import { GAME_VERSION, GAME_TAGLINE } from '@/game/version';

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [isTouch, setIsTouch] = useState(false);
  // 桌面端虚拟按键开关（偏好持久化到 CFG，刷新后保留）
  const [forceVk, setForceVk] = useState(false);
  const [scale, setScale] = useState(1);
  const [fs, setFs] = useState(false);
  const [fsErr, setFsErr] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 640;
    canvas.height = 480;
    mountGame(canvas);   // boot 内已 loadCfg，CFG 就绪

    const compute = () => {
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const inFs = !!document.fullscreenElement;
      setFs(inFs);
      // 实测游戏区可用空间（布局真实高度，替代旧的经验值预留——彻底修复底部内容被吞）
      const area = areaRef.current;
      const availW = (area?.clientWidth ?? window.innerWidth) - 12;
      // 触屏：为底部虚拟按键预留空间，避免遮挡画面
      const availH = (area?.clientHeight ?? window.innerHeight) - (touch ? 178 : 10);
      let s = Math.min(availW / 640, availH / 480);
      if (!inFs && s >= 1) s = Math.floor(s);        // 窗口模式整数缩放（像素锐利）
      else s = Math.max(0.4, Math.floor(s * 20) / 20); // 全屏允许小数填充
      setScale(s);
      setIsTouch(touch);
    };
    // 双 rAF：等 flex 布局完成后再测量
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      setForceVk(!!CFG.showVk);   // 恢复虚拟按键显示偏好（异步回调内 setState，避免级联渲染）
      compute();
    }));
    // PWA：生产环境注册 Service Worker（离线可玩；开发模式跳过以免干扰 HMR）
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* ignore */ });
    }
    window.addEventListener('resize', compute);
    document.addEventListener('fullscreenchange', compute);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', compute);
      window.removeEventListener('fullscreenchange', compute);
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

  const btn = 'home-vk select-none touch-none flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/85 text-zinc-200 font-bold active:bg-amber-900/70 active:border-amber-600 shadow-lg';
  const showVk = isTouch || forceVk;

  return (
    <main
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#04060a] text-zinc-200"
      onPointerDown={focusCanvas}
    >
      {/* ===== 背景装饰层 ===== */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        {/* 琥珀主光晕（护具辉光） */}
        <div className="home-glow absolute left-1/2 top-[16%] h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(216,164,58,0.10),transparent_65%)] blur-2xl" />
        {/* 青色辅助光晕（SOUL） */}
        <div className="absolute right-[8%] bottom-[6%] h-[300px] w-[420px] rounded-full bg-[radial-gradient(ellipse,rgba(88,214,200,0.06),transparent_65%)] blur-2xl" />
        {/* 收容网格 */}
        <div className="home-grid absolute inset-0" />
        {/* 暗角 */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.55)_100%)]" />
      </div>

      {/* ===== 顶栏（全屏时隐藏） ===== */}
      {!fs && (
        <header className="home-rise home-rise-1 relative z-20 flex w-full shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* 徽标方块 */}
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-amber-700/50 bg-gradient-to-b from-amber-950/60 to-black shadow-[0_0_14px_rgba(216,164,58,0.18)]">
              <span className="text-[15px] font-black text-amber-400">S</span>
              <span className="absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-cyan-400/80 shadow-[0_0_6px_rgba(88,214,200,0.9)]" />
            </span>
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="flex items-center gap-2">
                <span className="truncate text-[15px] font-black tracking-[0.14em] text-amber-400/95">
                  SCP-5000
                </span>
                <span className="hidden text-[11px] font-semibold tracking-[0.3em] text-zinc-500 sm:inline">
                  绝对排斥
                </span>
                <span className="hidden rounded border border-zinc-800 bg-zinc-900/60 px-1.5 py-px text-[9px] font-bold tracking-widest text-zinc-500 md:inline">
                  {GAME_VERSION}
                </span>
              </span>
              <span className="hidden text-[10px] tracking-[0.22em] text-zinc-600 sm:block">
                {GAME_TAGLINE}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              className="rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-cyan-700/60 hover:text-cyan-300"
              onClick={() => setForceVk((v) => {
                const nv = !v;
                CFG.showVk = nv;
                saveCfg();
                return nv;
              })}
            >{forceVk ? '关闭虚拟按键' : '虚拟按键'}</button>
            <button
              className="rounded-full border border-amber-800/50 bg-amber-950/30 px-3 py-1.5 text-[11px] font-semibold text-amber-400/90 transition-colors hover:border-amber-600 hover:text-amber-300"
              onClick={toggleFs}
              title="全屏 (F)"
            >⛶ 全屏</button>
          </div>
        </header>
      )}

      {/* ===== 游戏区（自适应） ===== */}
      <div
        ref={wrapRef}
        className={fs
          ? 'fixed inset-0 z-50 flex items-center justify-center bg-black'
          : 'relative z-10 flex min-h-0 flex-1 items-center justify-center px-2'}
        style={fs ? { background: '#000' } : undefined}
      >
        <div
          ref={areaRef}
          data-game-area
          className={fs ? 'flex h-full w-full items-center justify-center' : 'flex h-full w-full items-center justify-center'}
        >
          <div className="relative">
            {/* 画布外框光晕 */}
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-6 rounded-2xl bg-[radial-gradient(ellipse,rgba(216,164,58,0.07),transparent_70%)] blur-xl"
            />
            {/* 收容角标 */}
            <span aria-hidden className="home-corner -left-2 -top-2 border-l-2 border-t-2" />
            <span aria-hidden className="home-corner -right-2 -top-2 border-r-2 border-t-2" />
            <span aria-hidden className="home-corner -bottom-2 -left-2 border-b-2 border-l-2" />
            <span aria-hidden className="home-corner -bottom-2 -right-2 border-b-2 border-r-2" />

            <canvas
              ref={canvasRef}
              tabIndex={0}
              className="home-rise home-rise-2 block outline-none"
              style={{
                width: 640 * scale,
                height: 480 * scale,
                imageRendering: 'pixelated',
                boxShadow: fs
                  ? 'none'
                  : '0 0 0 1px rgba(216,164,58,0.14), 0 0 46px rgba(216,164,58,0.07), 0 18px 50px rgba(0,0,0,0.65)',
                background: '#020304',
                borderRadius: 6,
                touchAction: 'none',
              }}
            />

            {/* 悬浮层：REC 指示 + 全屏按钮 */}
            {!fs && (
              <div className="absolute -top-7 right-0 flex items-center gap-3 text-[10px] tracking-widest text-zinc-600">
                <span className="flex items-center gap-1.5">
                  <span className="home-rec h-1.5 w-1.5 rounded-full bg-red-500/90 shadow-[0_0_6px_rgba(239,68,68,0.8)]" />
                  LIVE · 640×480
                </span>
              </div>
            )}
            {!fs && (
              <button
                className="absolute right-2 top-2 z-10 rounded-md border border-amber-900/60 bg-black/55 px-2.5 py-1 text-xs font-bold text-amber-500/80 backdrop-blur-sm transition-colors hover:border-amber-500 hover:text-amber-300"
                onClick={toggleFs}
                title="全屏 (F)"
              >⛶</button>
            )}
          </div>
        </div>

        {/* 全屏内的底部按键说明条（纤细半透明） */}
        {fs && (
          <div className="absolute bottom-0 inset-x-0 z-40 hidden md:flex items-center justify-center gap-4 pb-1.5 pointer-events-none bg-gradient-to-t from-black/70 to-transparent">
            <span className="text-[11px] text-zinc-400/90 tracking-wide">
              方向键<span className="text-zinc-200">/</span>WASD 移动 · <span className="text-amber-500/90">Z</span> 互动 · <span className="text-zinc-200">X</span> 取消 · <span className="text-cyan-500/90">Shift</span> 认知过滤 · <span className="text-zinc-200">C</span> 菜单 · <span className="text-zinc-200">F</span> 退出全屏
            </span>
          </div>
        )}

        {/* 触屏/虚拟控制 */}
        {showVk && (
          <div className={fs
            ? 'fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 pointer-events-none'
            : 'fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 pointer-events-none'}>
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

      {/* ===== 全屏失败提示 ===== */}
      {fsErr && (
        <div className="relative z-20 mx-auto -mt-1 mb-1 rounded-md border border-amber-700/60 bg-amber-950/40 px-3 py-1.5 text-amber-300 text-xs max-w-[600px] text-center">
          {fsErr}
        </div>
      )}

      {/* ===== 键位速查条（桌面 · 非全屏） ===== */}
      {!fs && (
        <div className="home-rise home-rise-3 relative z-10 hidden w-full shrink-0 justify-center gap-4 px-4 pt-2 md:flex">
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd">W A S D</span> / <span className="home-kbd">↑↓←→</span>
            移动
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd !border-amber-800/60 !text-amber-300/90">Z</span>
            互动 / 确认
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd">X</span>
            取消
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd">C</span>
            菜单
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd !border-cyan-800/50 !text-cyan-300/90">Shift</span>
            认知过滤
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="home-kbd">F</span>
            全屏
          </span>
        </div>
      )}

      {/* ===== 底部信息（桌面 · 非全屏） ===== */}
      {!fs && (
        <footer className="home-rise home-rise-4 relative z-10 hidden w-full shrink-0 flex-col items-center gap-1 px-4 pb-2.5 text-center md:flex">
          <span className="text-[10.5px] text-zinc-600">
            基于 SCP Foundation 世界观 · 原作 SCP-5000 by Tanhony · CC BY-SA 3.0 · 战斗：战斗 / 行动 / 物品 / 仁慈
          </span>
          <span className="text-[10px] text-zinc-700">
            若字母键(WASD/Z/X)无响应：请将输入法切换为英文(EN)状态，或点击游戏画面一次，或使用上方「虚拟按键」
          </span>
        </footer>
      )}
    </main>
  );
}
