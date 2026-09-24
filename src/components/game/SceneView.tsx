'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Skull, Undo2, Home } from 'lucide-react';
import { useGame } from '@/lib/game/store';
import { getScene } from '@/lib/game/content';
import { Choice, GameSnapshot } from '@/lib/game/types';
import { TypewriterSequence } from './Typewriter';
import { audioEngine } from '@/lib/game/audio';

export function SceneView() {
  const sceneId = useGame((s) => s.sceneId);
  const view = useGame((s) => s.view);
  const resultText = useGame((s) => s.resultText);
  const hallucination = useGame((s) => s.hallucination);
  const enterCount = useGame((s) => s.enterCount);
  const shake = useGame((s) => s.shake);
  const choose = useGame((s) => s.choose);
  const confirmResult = useGame((s) => s.confirmResult);
  const reviveFromCheckpoint = useGame((s) => s.reviveFromCheckpoint);
  const backToTitle = useGame((s) => s.backToTitle);

  // 状态字段订阅（引用稳定）
  const hp = useGame((s) => s.hp);
  const energy = useGame((s) => s.energy);
  const sanity = useGame((s) => s.sanity);
  const humanity = useGame((s) => s.humanity);
  const day = useGame((s) => s.day);
  const filterOn = useGame((s) => s.filterOn);
  const items = useGame((s) => s.items);
  const documents = useGame((s) => s.documents);
  const flags = useGame((s) => s.flags);

  const scene = getScene(sceneId);

  // ---- 渲染期状态重置（跟随场景切换） ----
  const [textDone, setTextDone] = useState(false);
  const [cardVisible, setCardVisible] = useState(true);
  const [prevEnter, setPrevEnter] = useState(enterCount);
  if (prevEnter !== enterCount) {
    setPrevEnter(enterCount);
    setTextDone(false);
    setCardVisible(!!scene.chapterCard);
  }

  // 章节卡自动收起
  useEffect(() => {
    if (!cardVisible || !scene.chapterCard) return;
    audioEngine.sfx('unlock');
    const t = window.setTimeout(() => setCardVisible(false), 3400);
    return () => window.clearTimeout(t);
  }, [cardVisible, enterCount, scene]);

  const paragraphs = useMemo<string[]>(() => {
    const snap: GameSnapshot = { hp, energy, sanity, humanity, day, filterOn, items, documents, flags };
    return typeof scene.text === 'function' ? scene.text(snap) : scene.text;
  }, [scene, enterCount, hp, energy, sanity, humanity, day, filterOn, items, documents, flags]);

  const choices = useMemo<Choice[]>(() => {
    if (sceneId === 'sys_death') return [];
    const snap: GameSnapshot = { hp, energy, sanity, humanity, day, filterOn, items, documents, flags };
    return typeof scene.choices === 'function' ? scene.choices(snap) : scene.choices;
  }, [sceneId, scene, enterCount, hp, energy, sanity, humanity, day, filterOn, items, documents, flags]);

  const snap: GameSnapshot = { hp, energy, sanity, humanity, day, filterOn, items, documents, flags };

  const isDeath = sceneId === 'sys_death';
  const sanityShake = snap.sanity < 22;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* ===== 背景层 ===== */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={`${scene.bg}-${enterCount}`}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 1.4 } }}
          exit={{ opacity: 0, transition: { duration: 0.8 } }}
        >
          <div
            className="absolute inset-0 scp-kenburns bg-cover bg-center"
            style={{ backgroundImage: `url(${scene.bg})` }}
            role="img"
            aria-label={scene.location ?? '场景背景'}
          />
        </motion.div>
      </AnimatePresence>

      {/* 暗化渐变，保证文字可读 */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#05080a] via-[#05080a]/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05080a]/60 via-transparent to-[#05080a]/40" />

      {/* ===== 内容层 ===== */}
      <div className={`relative z-10 h-full flex flex-col ${sanityShake ? 'scp-shake' : ''}`} key={`shk-${shake}`}>
        {/* 叙事区 */}
        <div className="flex-1 overflow-y-auto scp-scrollbar px-4 md:px-8 pt-6 pb-2">
          <div className="max-w-3xl mx-auto">
            {/* 幻觉插入段 */}
            {hallucination && !isDeath && (
              <div className="mb-4 scp-glass border-[var(--scp-red)]/25 p-3.5">
                <p className="text-[13.5px] leading-[1.9] text-[#b8a8c8] scp-glitch-text">{hallucination}</p>
              </div>
            )}

            {view === 'scene' && (
              <div className={isDeath ? 'text-center pt-16 md:pt-24' : ''}>
                {isDeath ? (
                  <div className="space-y-6">
                    <Skull className="w-14 h-14 mx-auto text-[var(--scp-red)]" />
                    <div className="scp-terminal space-y-3 text-sm">
                      {paragraphs.map((p, i) => (
                        <p key={i} className="text-[var(--scp-red)]/90">
                          {p}
                        </p>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                      <button
                        className="group flex items-center justify-center gap-2 px-6 py-3 border border-[var(--scp-cyan)]/40 text-[var(--scp-cyan)] text-sm tracking-[0.2em] scp-mono hover:bg-[var(--scp-cyan)]/10 transition-all"
                        onClick={() => {
                          audioEngine.sfx('click');
                          reviveFromCheckpoint();
                        }}
                      >
                        <Undo2 className="w-4 h-4" /> 从检查点恢复
                      </button>
                      <button
                        className="flex items-center justify-center gap-2 px-6 py-3 border border-white/10 text-[var(--scp-text-dim)] text-sm tracking-[0.2em] scp-mono hover:border-white/25 hover:text-[var(--scp-text)] transition-all"
                        onClick={() => {
                          audioEngine.sfx('click');
                          backToTitle();
                        }}
                      >
                        <Home className="w-4 h-4" /> 返回标题
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="scp-glass p-4 md:p-6">
                    <div className="mb-4 flex items-center gap-2 text-[10px] scp-mono text-[var(--scp-text-dim)] tracking-[0.25em]">
                      <span className="w-1.5 h-1.5 bg-[var(--scp-cyan)] animate-pulse" />
                      {scene.location ?? '——'} · 日志记录中
                    </div>
                    <TypewriterSequence paragraphs={paragraphs} onAllDone={() => setTextDone(true)} />
                  </div>
                )}
              </div>
            )}

            {/* 结果展示区 */}
            {view === 'result' && (
              <div className="scp-glass p-4 md:p-6 border-[var(--scp-cyan)]/25 scp-fade-up">
                <div className="mb-4 flex items-center gap-2 text-[10px] scp-mono text-[var(--scp-amber)] tracking-[0.25em]">
                  <span className="w-1.5 h-1.5 bg-[var(--scp-amber)]" />
                  行动结果
                </div>
                <TypewriterSequence paragraphs={resultText} onAllDone={() => setTextDone(true)} />
              </div>
            )}
          </div>
        </div>

        {/* 选项区 */}
        <div className="shrink-0 px-4 md:px-8 pb-5 md:pb-7 pt-2">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {view === 'scene' && !isDeath && textDone && (
              <div className="space-y-2.5 scp-fade-up">
                {choices.map((c) => (
                  <ChoiceButton key={c.id} choice={c} snap={snap} onChoose={choose} />
                ))}
              </div>
            )}
            {view === 'result' && textDone && (
              <button
                className="w-full group flex items-center justify-center gap-2 px-6 py-3.5 border border-[var(--scp-cyan)]/50 text-[var(--scp-cyan)] text-sm tracking-[0.3em] scp-mono hover:bg-[var(--scp-cyan)]/10 transition-all scp-breathe"
                onClick={() => {
                  audioEngine.sfx('click');
                  confirmResult();
                }}
              >
                继续 <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ===== 章节过渡卡 ===== */}
      <AnimatePresence>
        {cardVisible && scene.chapterCard && (
          <motion.div
            className="fixed inset-0 z-50 bg-[#040608] flex items-center justify-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 1.1 } }}
          >
            <div className="text-center px-8">
              <div className="scp-mono text-[var(--scp-amber)] text-xs tracking-[0.6em] mb-5 scp-chapter-anim">
                {scene.chapterCard.no}
              </div>
              <h2
                className="scp-title text-3xl md:text-5xl text-[var(--scp-text)] font-light scp-chapter-anim"
                style={{ animationDelay: '0.5s' }}
              >
                {scene.chapterCard.title}
              </h2>
              <div
                className="scp-mono text-[var(--scp-text-dim)] text-xs md:text-sm tracking-[0.35em] mt-6 scp-fade-up"
                style={{ animationDelay: '1.6s' }}
              >
                {scene.chapterCard.subtitle}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChoiceButton({
  choice,
  snap,
  onChoose,
}: {
  choice: Choice;
  snap: GameSnapshot;
  onChoose: (c: Choice) => void;
}) {
  const filterOffBlock = choice.needsFilter && !snap.filterOn;
  const reqBlock = choice.requires ? !choice.requires(snap) : false;
  const blocked = filterOffBlock || reqBlock;

  return (
    <button
      disabled={blocked}
      onClick={() => onChoose(choice)}
      className={`w-full text-left group px-4 md:px-5 py-3.5 border transition-all duration-200 ${
        blocked
          ? 'border-white/5 opacity-45 cursor-not-allowed'
          : choice.danger
            ? 'border-[var(--scp-red)]/30 hover:border-[var(--scp-red)] hover:bg-[var(--scp-red)]/[0.08] scp-glass'
            : 'border-[var(--scp-cyan)]/20 hover:border-[var(--scp-cyan)]/70 hover:bg-[var(--scp-cyan)]/[0.06] scp-glass'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`scp-mono text-[10px] shrink-0 ${
            blocked ? 'text-[var(--scp-text-dim)]' : choice.danger ? 'text-[var(--scp-red)]' : 'text-[var(--scp-cyan)]'
          }`}
        >
          {choice.danger ? '▸!' : '▸'} {blocked ? '✕' : ''}
        </span>
        <span className="flex-1 min-w-0">
          <span
            className={`block text-[14px] md:text-[15px] leading-snug transition-colors ${
              blocked ? 'text-[var(--scp-text-dim)]' : 'text-[var(--scp-text)] group-hover:text-white'
            }`}
          >
            {choice.label}
          </span>
          {choice.sub && (
            <span className="block text-[11px] md:text-xs text-[var(--scp-text-dim)] mt-1 leading-relaxed">
              {choice.sub}
            </span>
          )}
          {blocked && (
            <span className="block text-[10px] md:text-[11px] text-[var(--scp-red)]/80 mt-1 scp-mono">
              {filterOffBlock ? '需要先在顶栏开启【认知过滤】' : choice.requiresHint ?? '条件不足'}
            </span>
          )}
        </span>
      </div>
    </button>
  );
}
