'use client';

import { useGame } from '@/lib/game/store';
import { ITEMS } from '@/lib/game/content/items';
import { DOCUMENTS } from '@/lib/game/content/documents';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Lock } from 'lucide-react';
import { useState } from 'react';

/* ============ 物品面板 ============ */
export function InventoryPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useGame((s) => s.items);
  const applyItem = useGame((s) => s.useItem);

  const entries = Object.entries(items).filter(([, n]) => n > 0);
  const consumables = entries.filter(([id]) => ITEMS[id]?.kind === 'consumable');
  const others = entries.filter(([id]) => ITEMS[id]?.kind !== 'consumable');

  return (
    <DrawerShell open={open} onClose={onClose} title="外挂物资架" subtitle="SCP-5000 · 物资管理系统">
      {entries.length === 0 && (
        <div className="py-14 text-center text-[var(--scp-text-dim)] text-sm">
          物资架空空如也。<br />你的全部家当，就是你自己。
        </div>
      )}
      <div className="space-y-2">
        {consumables.map(([id, count]) => {
          const def = ITEMS[id];
          return (
            <div key={id} className="scp-glass p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm text-[var(--scp-text)] flex items-center gap-2">
                  {def.name}
                  <span className="scp-mono text-[10px] text-[var(--scp-amber)]">×{count}</span>
                </div>
                <div className="text-[11px] leading-relaxed text-[var(--scp-text-dim)] mt-0.5">{def.desc}</div>
                {def.effects && (
                  <div className="text-[10px] scp-mono mt-1 text-[var(--scp-cyan-dim)]">
                    {def.effects.hp ? `生命+${def.effects.hp} ` : ''}
                    {def.effects.energy ? `能量+${def.effects.energy} ` : ''}
                    {def.effects.sanity ? `理智+${def.effects.sanity}` : ''}
                  </div>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-[var(--scp-cyan)]/40 text-[var(--scp-cyan)] hover:bg-[var(--scp-cyan)]/10 hover:text-[var(--scp-cyan)] h-8 text-xs shrink-0"
                onClick={() => applyItem(id)}
              >
                使用
              </Button>
            </div>
          );
        })}
        {others.map(([id, count]) => {
          const def = ITEMS[id];
          return (
            <div key={id} className="scp-glass p-3">
              <div className="text-sm text-[var(--scp-text)] flex items-center gap-2">
                {def.name}
                {count > 1 && <span className="scp-mono text-[10px] text-[var(--scp-amber)]">×{count}</span>}
                <span className="ml-auto text-[9px] px-1.5 py-0.5 border border-white/15 text-[var(--scp-text-dim)] scp-mono">
                  {def.kind === 'key' ? '关键' : def.kind === 'weapon' ? '武器' : '弹药'}
                </span>
              </div>
              <div className="text-[11px] leading-relaxed text-[var(--scp-text-dim)] mt-1">{def.desc}</div>
            </div>
          );
        })}
      </div>
    </DrawerShell>
  );
}

/* ============ 档案面板 ============ */
export function DocumentsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const documents = useGame((s) => s.documents);
  const [reading, setReading] = useState<string | null>(null);
  const doc = reading ? DOCUMENTS.find((d) => d.id === reading) : null;

  return (
    <DrawerShell
      open={open}
      onClose={onClose}
      title="护具档案库"
      subtitle={`已回收 ${documents.length} / ${DOCUMENTS.length} 份档案`}
    >
      {doc ? (
        <div>
          <Button
            size="sm"
            variant="outline"
            className="mb-4 border-[var(--scp-cyan)]/40 text-[var(--scp-cyan)] hover:bg-[var(--scp-cyan)]/10 h-7 text-xs"
            onClick={() => setReading(null)}
          >
            ← 返回列表
          </Button>
          <div className="border-l-2 border-[var(--scp-cyan)]/50 pl-4 mb-4">
            <div className="text-[10px] scp-mono text-[var(--scp-amber)]">{doc.clearance}</div>
            <h3 className="text-base text-[var(--scp-text)] font-medium mt-1">{doc.title}</h3>
            <div className="text-[10px] text-[var(--scp-text-dim)] mt-1">来源：{doc.source}</div>
          </div>
          <ScrollArea className="h-[46vh] pr-3 scp-scrollbar">
            <div className="scp-terminal space-y-4 text-[13px] leading-[1.95]">
              {doc.content.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </ScrollArea>
        </div>
      ) : (
        <div className="space-y-2">
          {DOCUMENTS.map((d) => {
            const unlocked = documents.includes(d.id);
            return unlocked ? (
              <button
                key={d.id}
                className="w-full text-left scp-glass p-3 hover:border-[var(--scp-cyan)]/50 transition-colors group"
                onClick={() => setReading(d.id)}
              >
                <div className="text-sm text-[var(--scp-text)] group-hover:text-[var(--scp-cyan)] transition-colors flex items-center gap-2">
                  {d.title}
                </div>
                <div className="text-[10px] text-[var(--scp-text-dim)] mt-1 scp-mono">
                  {d.clearance} · {d.source}
                </div>
              </button>
            ) : (
              <div key={d.id} className="scp-glass p-3 opacity-40">
                <div className="text-sm text-[var(--scp-text-dim)] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5" />
                  <span className="scp-mono">[档案未回收]</span>
                </div>
                <div className="text-[10px] text-[var(--scp-text-dim)]/60 mt-1 scp-mono">
                  继续旅程以寻找散落各地的记录
                </div>
              </div>
            );
          })}
          <div className={cn('text-[10px] scp-mono text-center pt-3', documents.length >= 13 ? 'text-[var(--scp-amber)]' : 'text-[var(--scp-text-dim)]')}>
            {documents.length >= 13
              ? '◈ 全部档案已回收 —— 真相完整'
              : '提示：集齐全部档案可解锁真结局《为什么》'}
          </div>
        </div>
      )}
    </DrawerShell>
  );
}

/* ============ 面板外壳 ============ */
function DrawerShell({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button
        aria-label="关闭"
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md h-full bg-[#080c0e] border-l border-[var(--scp-cyan)]/15 shadow-[-20px_0_60px_rgba(0,0,0,0.6)] flex flex-col scp-fade-up">
        <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-[var(--scp-cyan)] scp-mono tracking-[0.2em] text-sm">{title}</h2>
            <div className="text-[10px] text-[var(--scp-text-dim)] mt-0.5">{subtitle}</div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="border-white/15 text-[var(--scp-text-dim)] hover:text-[var(--scp-red)] hover:border-[var(--scp-red)]/50 h-7 text-xs"
            onClick={onClose}
          >
            关闭 ✕
          </Button>
        </div>
        <ScrollArea className="flex-1 p-4 scp-scrollbar">{children}</ScrollArea>
      </div>
    </div>
  );
}
