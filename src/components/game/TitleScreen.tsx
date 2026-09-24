'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Play, RotateCcw, BookOpen, X } from 'lucide-react';
import { useGame } from '@/lib/game/store';
import { audioEngine } from '@/lib/game/audio';

export function TitleScreen() {
  const hasSave = useGame((s) => s.hasSave);
  const newGame = useGame((s) => s.newGame);
  const continueGame = useGame((s) => s.continueGame);
  const checkSave = useGame((s) => s.checkSave);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    checkSave();
  }, [checkSave]);

  const start = (fn: () => void) => () => {
    audioEngine.start();
    audioEngine.sfx('click');
    fn();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* 背景图 */}
      <div
        className="absolute inset-0 scp-kenburns bg-cover bg-center"
        style={{ backgroundImage: 'url(/images/scenes/title.png)' }}
        role="img"
        aria-label="荒野中独行的一人"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#04060a] via-[#04060a]/45 to-[#04060a]/70" />

      <div className="relative z-10 h-full flex flex-col items-center justify-center px-6">
        {/* 标题区 */}
        <div className="text-center mb-10 md:mb-14">
          <div className="scp-mono text-[10px] md:text-xs tracking-[0.7em] text-[var(--scp-amber)]/90 mb-4 scp-fade-up">
            SCP · FOUNDATION · 特外收容档案
          </div>
          <h1 className="scp-title text-4xl md:text-6xl lg:text-7xl font-extralight text-[var(--scp-text)] tracking-[0.18em]">
            SCP-5000
          </h1>
          <div className="mt-3 md:mt-4 text-lg md:text-2xl text-[var(--scp-cyan)] tracking-[0.55em] font-light scp-mono scp-fade-up" style={{ animationDelay: '0.4s' }}>
            绝对排斥
          </div>
          <div className="mt-5 md:mt-7 text-[11px] md:text-sm text-[var(--scp-text-dim)] tracking-[0.25em] scp-fade-up" style={{ animationDelay: '0.8s' }}>
            为什么？ —— 一段关于生存、绝望与终极抉择的旅程
          </div>
        </div>

        {/* 按钮区 */}
        <div className="w-full max-w-sm space-y-3 scp-fade-up" style={{ animationDelay: '1.1s' }}>
          {hasSave && (
            <button
              onClick={start(continueGame)}
              className="w-full group flex items-center justify-between px-6 py-4 border border-[var(--scp-cyan)]/50 text-[var(--scp-cyan)] scp-glass hover:bg-[var(--scp-cyan)]/10 hover:border-[var(--scp-cyan)] transition-all scp-breathe"
            >
              <span className="flex items-center gap-3 text-sm tracking-[0.3em] scp-mono">
                <RotateCcw className="w-4 h-4" /> 继续旅程
              </span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </button>
          )}
          <button
            onClick={start(newGame)}
            className="w-full group flex items-center justify-between px-6 py-4 border border-white/15 text-[var(--scp-text)] hover:border-[var(--scp-cyan)]/70 hover:text-[var(--scp-cyan)] hover:bg-[var(--scp-cyan)]/5 transition-all scp-glass"
          >
            <span className="flex items-center gap-3 text-sm tracking-[0.3em] scp-mono">
              <Play className="w-4 h-4" /> {hasSave ? '新的旅程（覆盖存档）' : '开始旅程'}
            </span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
          </button>
          <button
            onClick={() => {
              audioEngine.sfx('click');
              setShowHelp(true);
            }}
            className="w-full group flex items-center justify-between px-6 py-4 border border-white/10 text-[var(--scp-text-dim)] hover:border-white/30 hover:text-[var(--scp-text)] transition-all scp-glass"
          >
            <span className="flex items-center gap-3 text-sm tracking-[0.3em] scp-mono">
              <BookOpen className="w-4 h-4" /> 护具操作说明
            </span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
          </button>
        </div>

        {/* 内容预警与版权 */}
        <div className="absolute bottom-4 md:bottom-6 px-6 text-center space-y-1.5">
          <div className="text-[9px] md:text-[10px] text-[var(--scp-text-dim)]/70 tracking-[0.15em]">
            本作含恐怖、暴力与心理惊悚元素 · 请酌情游玩 · 进度自动保存于本地
          </div>
          <div className="text-[9px] md:text-[10px] text-[var(--scp-text-dim)]/50 tracking-[0.1em]">
            基于 SCP Foundation 世界观改编 · 原文档 SCP-5000《为什么？》作者 Tanhony · 遵循 CC BY-SA 3.0
          </div>
        </div>
      </div>

      {/* 说明弹窗 */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowHelp(false)} aria-label="关闭" />
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative scp-glass border-[var(--scp-cyan)]/30 max-w-lg w-full p-6 md:p-8 max-h-[80vh] overflow-y-auto scp-scrollbar"
          >
            <button
              className="absolute top-4 right-4 text-[var(--scp-text-dim)] hover:text-[var(--scp-red)] transition-colors"
              onClick={() => setShowHelp(false)}
              aria-label="关闭"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="scp-mono text-[var(--scp-cyan)] tracking-[0.25em] text-sm mb-5">绝对排斥护具 · 穿戴者须知</h3>
            <div className="space-y-4 text-[13px] leading-[1.9] text-[var(--scp-text)]/90">
              <div>
                <div className="text-[var(--scp-amber)] scp-mono text-xs mb-1">◈ 三项生存指标</div>
                <p>【生命体征】归零即死亡，可从章节检查点恢复；【排斥场能量】驱动护具一切功能，耗尽将强制休眠；【理智指数】过低会产生幻象、耳鸣与画面扭曲——相信你看到的一切之前，先怀疑它。</p>
              </div>
              <div>
                <div className="text-[var(--scp-amber)] scp-mono text-xs mb-1">◈ 认知过滤</div>
                <p>顶栏开关。开启后，世界将拒绝"看见"你——大部分潜行选项需要它；代价是每次移动消耗能量。它防得住人类的眼睛，防不住……其他东西。</p>
              </div>
              <div>
                <div className="text-[var(--scp-amber)] scp-mono text-xs mb-1">◈ 档案收集</div>
                <p>散落各处的 13 份档案记录着事件的全部真相。集齐全部档案并抵达终点，将解锁隐藏的真相结局。</p>
              </div>
              <div>
                <div className="text-[var(--scp-amber)] scp-mono text-xs mb-1">◈ 人性</div>
                <p>你的每个选择都在悄悄称量你还是不是"人"。它不会显示在任何面板上，但它决定结局的余温。</p>
              </div>
              <div>
                <div className="text-[var(--scp-amber)] scp-mono text-xs mb-1">◈ 闪烁者</div>
                <p>某些实体不受排斥场影响。护具数据库的建议是：保持注视。你的注视能冻结它们——代价是理智。</p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
