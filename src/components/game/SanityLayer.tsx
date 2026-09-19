'use client';

import { useEffect, useState } from 'react';
import { useGame } from '@/lib/game/store';

/**
 * 理智驱动的全局视觉特效层：
 * - <70 暗角加深
 * - <50 轻微模糊脉冲 + 噪点
 * - <35 色相偏移 + 偶发撕裂条
 * - <20 剧烈扭曲 + 抖动
 */
export function SanityLayer() {
  const sanity = useGame((s) => s.sanity);
  const shake = useGame((s) => s.shake);
  const [tearing, setTearing] = useState(false);

  // 低理智时随机触发撕裂条
  useEffect(() => {
    if (sanity >= 35) {
      setTearing(false);
      return;
    }
    let alive = true;
    const loop = () => {
      if (!alive) return;
      const delay = 3000 + Math.random() * (sanity < 20 ? 3500 : 8000);
      window.setTimeout(() => {
        if (!alive) return;
        setTearing(true);
        audioEngineGlitch();
        window.setTimeout(() => alive && setTearing(false), 180);
        loop();
      }, delay);
    };
    loop();
    return () => {
      alive = false;
    };
  }, [sanity]);

  const blur = sanity < 20 ? 1.6 : sanity < 35 ? 0.7 : sanity < 50 ? 0.3 : 0;
  const hue = sanity < 20 ? -18 : sanity < 35 ? -8 : 0;
  const saturate = sanity < 35 ? 0.72 : sanity < 50 ? 0.86 : 0.96;
  const contrast = sanity < 20 ? 1.18 : 1;

  return (
    <>
      {/* 扭曲滤镜层（覆盖在内容上方的视觉滤网） */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] transition-all duration-1000"
        style={{
          backdropFilter: blur > 0 ? `blur(${blur}px)` : undefined,
          background: `radial-gradient(ellipse at center, transparent 46%, rgba(4,6,10,${
            0.35 + (100 - sanity) / 160
          }) 100%)`,
        }}
      />
      {/* 色彩偏移：用混合层模拟 */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[61] transition-opacity duration-[2000ms]"
        style={{
          background: sanity < 35
            ? 'linear-gradient(rgba(224,82,82,0.05), rgba(126,232,220,0.04))'
            : 'transparent',
          mixBlendMode: 'screen',
          filter: `hue-rotate(${hue}deg) saturate(${saturate}) contrast(${contrast})`,
          opacity: sanity < 35 ? 1 : 0,
        }}
      />
      {/* 撕裂条 */}
      {tearing && (
        <>
          <div
            aria-hidden
            className="pointer-events-none fixed z-[62] bg-[var(--scp-cyan)]/12"
            style={{
              left: 0,
              right: 0,
              top: `${15 + Math.random() * 60}%`,
              height: `${2 + Math.random() * 7}px`,
              transform: `translateX(${(Math.random() - 0.5) * 40}px) skewX(-8deg)`,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none fixed z-[62] bg-[var(--scp-red)]/10"
            style={{
              left: 0,
              right: 0,
              top: `${20 + Math.random() * 55}%`,
              height: `${1 + Math.random() * 5}px`,
              transform: `translateX(${(Math.random() - 0.5) * 30}px)`,
            }}
          />
        </>
      )}
      {/* 抖动触发器（通过 key 重放动画） */}
      {shake > 0 && (
        <div
          key={shake}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[63]"
          onDoubleClick={() => {}}
        />
      )}
    </>
  );
}

function audioEngineGlitch() {
  // 延迟导入避免循环依赖
  import('@/lib/game/audio').then(({ audioEngine }) => audioEngine.sfx('glitch'));
}
