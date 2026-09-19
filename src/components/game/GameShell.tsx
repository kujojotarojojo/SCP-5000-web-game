'use client';

import { useEffect, useState } from 'react';
import { useGame } from '@/lib/game/store';
import { audioEngine } from '@/lib/game/audio';
import { TitleScreen } from './TitleScreen';
import { SceneView } from './SceneView';
import { EndScreen } from './EndScreen';
import { StatsHUD, useMutedRestore } from './StatsHUD';
import { InventoryPanel, DocumentsPanel } from './InventoryPanel';
import { SanityLayer } from './SanityLayer';
import { MinigameHost } from '@/components/minigames/MinigameHost';
import { ALL_SCENES } from '@/lib/game/content';

/** 预加载全部场景背景图 */
function usePreloadImages() {
  useEffect(() => {
    const urls = Array.from(new Set(ALL_SCENES.map((s) => s.bg)));
    urls.forEach((u) => {
      const img = new Image();
      img.src = u;
    });
  }, []);
}

export function GameShell() {
  const phase = useGame((s) => s.phase);
  const pendingMinigame = useGame((s) => s.pendingMinigame);
  const finishMinigame = useGame((s) => s.finishMinigame);
  const sanity = useGame((s) => s.sanity);
  const hp = useGame((s) => s.hp);
  const [invOpen, setInvOpen] = useState(false);
  const [docOpen, setDocOpen] = useState(false);

  useMutedRestore();
  usePreloadImages();

  // 理智 → 音频氛围联动
  useEffect(() => {
    if (phase === 'playing') {
      audioEngine.setSanityLevel(sanity);
    } else {
      audioEngine.setHeartbeat(0);
    }
  }, [sanity, phase]);

  // 低生命脉冲
  const lowHp = phase === 'playing' && hp < 30;

  return (
    <div className={`fixed inset-0 bg-[var(--scp-bg)] overflow-hidden ${lowHp ? 'scp-lowpulse' : ''}`}>
      {/* 主内容 */}
      <div className="absolute inset-0">
        {phase === 'title' && <TitleScreen />}
        {phase === 'playing' && (
          <div className="h-full flex flex-col">
            <StatsHUD onOpenInventory={() => setInvOpen(true)} onOpenDocuments={() => setDocOpen(true)} />
            <div className="flex-1 relative min-h-0">
              <SceneView />
            </div>
          </div>
        )}
        {phase === 'ending' && <EndScreen />}
      </div>

      {/* 理智特效层 */}
      {phase === 'playing' && <SanityLayer />}

      {/* CRT 氛围：扫描线 + 噪点 + 暗角 */}
      <div className="pointer-events-none fixed inset-0 z-[65] scp-scanlines opacity-60" aria-hidden />
      <div
        className="pointer-events-none fixed inset-0 z-[66] scp-noise"
        style={{ opacity: phase === 'playing' && sanity < 50 ? 0.05 : 0.025, mixBlendMode: 'overlay' }}
        aria-hidden
      />
      <div className="pointer-events-none fixed inset-0 z-[67] scp-vignette" aria-hidden />

      {/* 面板 */}
      <InventoryPanel open={invOpen} onClose={() => setInvOpen(false)} />
      <DocumentsPanel open={docOpen} onClose={() => setDocOpen(false)} />

      {/* 小游戏 */}
      {phase === 'playing' && pendingMinigame && (
        <MinigameHost spec={pendingMinigame} onFinish={(ok) => finishMinigame(ok)} />
      )}
    </div>
  );
}
