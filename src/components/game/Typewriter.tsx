'use client';

import { useEffect, useRef, useState } from 'react';
import { audioEngine } from '@/lib/game/audio';

interface TypewriterProps {
  text: string;
  speed?: number; // ms/char
  onDone?: () => void;
  className?: string;
  glitch?: boolean;
}

/** 单段打字机文本 */
export function Typewriter({ text, speed = 24, onDone, className, glitch }: TypewriterProps) {
  const [shown, setShown] = useState(0);
  const [prevText, setPrevText] = useState(text);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // 渲染期间检测文本变化并重置（React 官方推荐的派生状态重置模式）
  if (prevText !== text) {
    setPrevText(text);
    setShown(0);
  }

  const done = shown >= text.length;

  // 打字推进
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => {
      setShown((s) => Math.min(text.length, s + 1));
      if (shown % 3 === 0) audioEngine.sfx('type');
    }, speed);
    return () => window.clearTimeout(t);
  }, [done, shown, text.length, speed]);

  // 完成回调
  useEffect(() => {
    if (done) onDoneRef.current?.();
  }, [done]);

  return (
    <span className={`${className ?? ''} ${!done ? 'scp-cursor' : ''} ${glitch ? 'scp-glitch-text' : ''}`}>
      {text.slice(0, shown)}
    </span>
  );
}

/** 段落序列打字机：逐段揭示，可一键跳过全部 */
export function TypewriterSequence({
  paragraphs,
  onAllDone,
  glitch,
}: {
  paragraphs: string[];
  onAllDone?: () => void;
  glitch?: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const [skipAll, setSkipAll] = useState(false);
  const [doneFor, setDoneFor] = useState<string[] | null>(null);
  const [prevParagraphs, setPrevParagraphs] = useState(paragraphs);
  const timerRef = useRef<number | null>(null);

  // 渲染期间检测段落变化并重置
  if (prevParagraphs !== paragraphs) {
    setPrevParagraphs(paragraphs);
    setIdx(0);
    setSkipAll(false);
    setDoneFor(null);
  }

  const allDone = doneFor === paragraphs;

  // 段落变化后清理遗留的推进定时器
  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [paragraphs]);

  // 卸载清理
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const finishAll = () => {
    if (doneFor !== paragraphs) {
      setDoneFor(paragraphs);
      onAllDone?.();
    }
  };

  const handleParaDone = () => {
    if (idx < paragraphs.length - 1) {
      timerRef.current = window.setTimeout(() => setIdx((i) => i + 1), 300);
    } else {
      finishAll();
    }
  };

  if (paragraphs.length === 0) return null;

  const visibleCount = skipAll ? paragraphs.length : idx + 1;

  return (
    <div className="space-y-3.5">
      {paragraphs.slice(0, visibleCount - 1).map((p, i) => (
        <p key={i} className="leading-[1.9] text-[14.5px] md:text-[16.5px] text-[var(--scp-text)]/95">
          {p}
        </p>
      ))}
      {skipAll ? (
        <p className="leading-[1.9] text-[14.5px] md:text-[16.5px] text-[var(--scp-text)]/95">
          {paragraphs[visibleCount - 1]}
        </p>
      ) : (
        <p className="leading-[1.9] text-[14.5px] md:text-[16.5px] text-[var(--scp-text)]/95">
          <Typewriter
            key={`${idx}-${paragraphs[idx]}`}
            text={paragraphs[idx]}
            glitch={glitch}
            onDone={handleParaDone}
          />
        </p>
      )}
      {!allDone && (
        <button
          className="text-[11px] tracking-[0.25em] text-[var(--scp-text-dim)] hover:text-[var(--scp-cyan)] transition-colors scp-mono"
          onClick={(e) => {
            e.stopPropagation();
            setSkipAll(true);
            finishAll();
          }}
        >
          [ 跳过 ▸▸ ]
        </button>
      )}
    </div>
  );
}
