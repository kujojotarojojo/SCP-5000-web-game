'use client';

import { MinigameSpec } from '@/lib/game/types';
import { QteGame } from '@/components/minigames/QteGame';
import { RadioGame } from '@/components/minigames/RadioGame';
import { HackGame } from '@/components/minigames/HackGame';
import { GazeGame } from '@/components/minigames/GazeGame';
import { ThrowGame } from '@/components/minigames/ThrowGame';

export function MinigameHost({ spec, onFinish }: { spec: MinigameSpec; onFinish: (success: boolean) => void }) {
  switch (spec.kind) {
    case 'qte_suit':
    case 'qte_climb':
      return <QteGame spec={spec} onFinish={onFinish} rounds={5} lives={2} timeLimit={1900} />;
    case 'radio':
      return <RadioGame spec={spec} onFinish={onFinish} />;
    case 'hack':
      return <HackGame spec={spec} onFinish={onFinish} />;
    case 'gaze1':
      return <GazeGame spec={spec} onFinish={onFinish} unlockSeconds={26} drain={13} recover={6} approach={4.2} glitch={false} />;
    case 'gaze2':
      return <GazeGame spec={spec} onFinish={onFinish} unlockSeconds={30} drain={15} recover={5.5} approach={4.4} glitch />;
    case 'throw':
      return <ThrowGame spec={spec} onFinish={onFinish} />;
    default:
      return null;
  }
}
