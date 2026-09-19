'use client';

import { useEffect } from 'react';
import {
  Backpack,
  BatteryCharging,
  CalendarDays,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  MapPin,
  Volume2,
  VolumeX,
  Activity,
} from 'lucide-react';
import { useGame } from '@/lib/game/store';
import { CHAPTER_LABELS } from '@/lib/game/types';
import { getScene } from '@/lib/game/content';
import { audioEngine } from '@/lib/game/audio';

function StatBar({
  icon,
  label,
  value,
  color,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <span className={`shrink-0 ${danger ? 'text-[var(--scp-red)]' : 'text-[var(--scp-cyan-dim)]'}`}>{icon}</span>
      <div className="flex-1">
        <div className="flex justify-between items-baseline leading-none mb-1">
          <span className="text-[9px] tracking-[0.2em] scp-mono text-[var(--scp-text-dim)]">{label}</span>
          <span className={`text-[10px] scp-mono ${danger ? 'text-[var(--scp-red)]' : 'text-[var(--scp-text)]'}`}>
            {Math.round(value)}
          </span>
        </div>
        <div className="h-[5px] bg-black/60 border border-white/5 overflow-hidden">
          <div
            className="h-full transition-[width] duration-700 ease-out"
            style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color, boxShadow: `0 0 8px ${color}` }}
          />
        </div>
      </div>
    </div>
  );
}

export function StatsHUD({
  onOpenInventory,
  onOpenDocuments,
}: {
  onOpenInventory: () => void;
  onOpenDocuments: () => void;
}) {
  const hp = useGame((s) => s.hp);
  const energy = useGame((s) => s.energy);
  const sanity = useGame((s) => s.sanity);
  const day = useGame((s) => s.day);
  const filterOn = useGame((s) => s.filterOn);
  const sceneId = useGame((s) => s.sceneId);
  const systemAlert = useGame((s) => s.systemAlert);
  const docCount = useGame((s) => s.documents.length);
  const toggleFilter = useGame((s) => s.toggleFilter);
  const muted = useGame((s) => s.muted);
  const setMuted = useGame((s) => s.setMuted);
  const scene = getScene(sceneId);

  return (
    <div className="relative z-30 select-none">
      {/* 顶栏 */}
      <div className="scp-glass border-t-0 border-x-0 px-3 md:px-5 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2 order-1">
          <MapPin className="w-3.5 h-3.5 text-[var(--scp-cyan)]" />
          <div className="leading-tight">
            <div className="text-[10px] md:text-[11px] tracking-[0.15em] text-[var(--scp-cyan)] scp-mono">
              {CHAPTER_LABELS[scene.chapter]}
            </div>
            <div className="text-[9px] text-[var(--scp-text-dim)] truncate max-w-[130px] md:max-w-none">
              {scene.location ?? '——'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 order-3 md:order-2 text-[var(--scp-text-dim)]">
          <CalendarDays className="w-3.5 h-3.5" />
          <span className="text-[11px] scp-mono">第 {day} 天</span>
        </div>

        <div className="flex items-center gap-4 order-2 md:order-3 flex-1 min-w-[260px]">
          <StatBar
            icon={<HeartPulse className="w-4 h-4" />}
            label="生命体征"
            value={hp}
            color={hp < 30 ? '#e05252' : '#d98a6a'}
            danger={hp < 30}
          />
          <StatBar
            icon={<BatteryCharging className="w-4 h-4" />}
            label="排斥场能量"
            value={energy}
            color={energy < 20 ? '#e05252' : '#7ee8dc'}
            danger={energy < 20}
          />
          <StatBar
            icon={<Activity className="w-4 h-4" />}
            label="理智指数"
            value={sanity}
            color={sanity < 35 ? '#e05252' : sanity < 60 ? '#e8b04b' : '#8fb996'}
            danger={sanity < 35}
          />
        </div>

        <div className="flex items-center gap-2 order-4">
          {/* 认知过滤开关 */}
          <button
            onClick={toggleFilter}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 border text-[10px] tracking-[0.15em] scp-mono transition-all ${
              filterOn
                ? 'border-[var(--scp-cyan)] text-[var(--scp-cyan)] bg-[var(--scp-cyan)]/10 shadow-[0_0_14px_rgba(126,232,220,0.25)]'
                : 'border-white/10 text-[var(--scp-text-dim)] hover:border-[var(--scp-cyan)]/50 hover:text-[var(--scp-cyan)]'
            }`}
            title="认知过滤：激活后你将被世界忽略，但每次移动消耗能量"
          >
            {filterOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">认知过滤{filterOn ? '·开' : '·关'}</span>
          </button>

          <button
            onClick={onOpenInventory}
            className="p-2 border border-white/10 text-[var(--scp-text-dim)] hover:text-[var(--scp-cyan)] hover:border-[var(--scp-cyan)]/50 transition-all"
            title="物品栏"
            aria-label="打开物品栏"
          >
            <Backpack className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenDocuments}
            className="relative p-2 border border-white/10 text-[var(--scp-text-dim)] hover:text-[var(--scp-cyan)] hover:border-[var(--scp-cyan)]/50 transition-all"
            title="护具档案库"
            aria-label="打开档案库"
          >
            <FileText className="w-4 h-4" />
            {docCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-[var(--scp-amber)] text-black text-[9px] px-1 min-w-[16px] text-center scp-mono font-bold">
                {docCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMuted(!muted)}
            className="p-2 border border-white/10 text-[var(--scp-text-dim)] hover:text-[var(--scp-cyan)] hover:border-[var(--scp-cyan)]/50 transition-all"
            title={muted ? '开启声音' : '静音'}
            aria-label={muted ? '开启声音' : '静音'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 系统警报浮条：随 systemAlert 存在而显示，场景切换自动清除 */}
      {systemAlert && (
        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 z-40 scp-glass border-[var(--scp-red)]/40 px-4 py-1.5 max-w-[92vw]">
          <div className="text-[11px] md:text-xs text-[var(--scp-red)] scp-mono tracking-wider text-center">
            {systemAlert}
          </div>
        </div>
      )}
    </div>
  );
}

/** 静音状态恢复 */
export function useMutedRestore() {
  const setMuted = useGame((s) => s.setMuted);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem('scp5000_muted');
    if (saved === '1') {
      audioEngine.setMuted(true);
      setMuted(true);
    }
  }, [setMuted]);
}
