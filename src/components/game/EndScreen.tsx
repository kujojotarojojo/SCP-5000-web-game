'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Home, RotateCcw } from 'lucide-react';
import { useGame } from '@/lib/game/store';
import { TypewriterSequence } from './Typewriter';
import { audioEngine } from '@/lib/game/audio';

export function EndScreen() {
  const ending = useGame((s) => s.ending);
  const backToTitle = useGame((s) => s.backToTitle);
  const newGame = useGame((s) => s.newGame);

  useEffect(() => {
    if (ending) {
      audioEngine.setHeartbeat(0);
      audioEngine.setStatic(0.02);
      audioEngine.setSanityLevel(100);
    }
  }, [ending]);

  if (!ending) return null;

  const isTrue = ending.endingKind === 'true';
  const bg =
    ending.endingKind === 'b'
      ? '/images/scenes/ending_b.png'
      : '/images/scenes/ending_a.png';

  return (
    <div className="relative w-full h-full overflow-y-auto scp-scrollbar">
      <div
        className="fixed inset-0 scp-kenburns bg-cover bg-center"
        style={{ backgroundImage: `url(${bg})` }}
        role="img"
        aria-label="结局"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#04060a]/75 via-[#04060a]/45 to-[#04060a]/90" />

      <div className="relative z-10 min-h-full flex flex-col items-center justify-center px-5 md:px-8 py-16">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.4 }}
          className="w-full max-w-3xl"
        >
          <div className="text-center mb-8 md:mb-12">
            <div
              className={`scp-mono text-[10px] md:text-xs tracking-[0.6em] mb-4 ${
                isTrue ? 'text-[var(--scp-amber)]' : ending.endingKind === 'a' ? 'text-[var(--scp-cyan)]' : 'text-[var(--scp-red)]'
              }`}
            >
              {ending.endingKind === 'b' ? 'ENDING · B' : 'ENDING · A'}
            </div>
            <h1 className="text-3xl md:text-5xl font-extralight text-[var(--scp-text)] tracking-[0.2em] scp-title">
              {ending.title}
            </h1>
            <div className="mt-4 text-[11px] md:text-sm text-[var(--scp-text-dim)] tracking-[0.3em]">
              {ending.subtitle}
            </div>
          </div>

          <div className="scp-glass p-5 md:p-8">
            <TypewriterSequence paragraphs={ending.paragraphs} />
          </div>

          {/* 结算 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.5, duration: 1.2 }}
            className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div className="scp-glass p-4 text-center">
              <div className="scp-mono text-[9px] tracking-[0.3em] text-[var(--scp-text-dim)] mb-1.5">旅程天数</div>
              <div className="text-xl text-[var(--scp-cyan)] scp-mono">{ending.day}</div>
            </div>
            <div className="scp-glass p-4 text-center">
              <div className="scp-mono text-[9px] tracking-[0.3em] text-[var(--scp-text-dim)] mb-1.5">回收档案</div>
              <div className={`text-xl scp-mono ${ending.docCount >= 13 ? 'text-[var(--scp-amber)]' : 'text-[var(--scp-cyan)]'}`}>
                {ending.docCount} / 13
              </div>
            </div>
            <div className="scp-glass p-4 text-center">
              <div className="scp-mono text-[9px] tracking-[0.3em] text-[var(--scp-text-dim)] mb-1.5">人性评估</div>
              <div className="text-[13px] leading-snug text-[var(--scp-text)] pt-1">{ending.humanityLabel}</div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 3.2, duration: 1.2 }}
            className="mt-8 flex flex-col sm:flex-row gap-3 justify-center"
          >
            <button
              className="flex items-center justify-center gap-2 px-8 py-3.5 border border-[var(--scp-cyan)]/50 text-[var(--scp-cyan)] text-sm tracking-[0.3em] scp-mono hover:bg-[var(--scp-cyan)]/10 transition-all"
              onClick={() => {
                audioEngine.sfx('click');
                newGame();
              }}
            >
              <RotateCcw className="w-4 h-4" /> 再走一次
            </button>
            <button
              className="flex items-center justify-center gap-2 px-8 py-3.5 border border-white/15 text-[var(--scp-text-dim)] text-sm tracking-[0.3em] scp-mono hover:border-white/30 hover:text-[var(--scp-text)] transition-all"
              onClick={() => {
                audioEngine.sfx('click');
                backToTitle();
              }}
            >
              <Home className="w-4 h-4" /> 返回标题
            </button>
          </motion.div>

          <div className="mt-10 text-center text-[10px] text-[var(--scp-text-dim)]/60 tracking-[0.2em] leading-loose">
            感谢游玩 · 皮特罗·威尔逊的旅程到此为止<br />
            基于 SCP Foundation 世界观 · CC BY-SA 3.0 · 原作：Tanhony
          </div>
        </motion.div>
      </div>
    </div>
  );
}
