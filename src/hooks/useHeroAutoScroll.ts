import { useEffect, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';

type Options = {
  count: number;       // kitne hero cards hain
  step: number;        // ek card ki chaudai + gap
  enabled: boolean;    // sirf Home tab par chale
  intervalMs?: number; // kitni der me agla card (default 2000)
  resumeMs?: number;   // haath hatne ke baad kitni der me wapas (default 3000)
};

export function useHeroAutoScroll({
  count,
  step,
  enabled,
  intervalMs = 2000,
  resumeMs = 3000,
}: Options) {
  const ref = useRef<ScrollView>(null);
  const idxRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [index, setIndex] = useState(0);

  // Har intervalMs par agla card; last ke baad wapas pehla
  useEffect(() => {
    if (!enabled || count < 2) return;
    const t = setInterval(() => {
      if (pausedRef.current) return;
      const next = (idxRef.current + 1) % count;
      idxRef.current = next;
      ref.current?.scrollTo({ x: next * step, animated: true });
      setIndex(next);
    }, intervalMs);
    return () => clearInterval(t);
  }, [enabled, count, step, intervalMs]);

  // Screen band ho to timer saaf karo
  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  // User ne haath lagaya: auto-scroll ruk jaye
  const onDragStart = () => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  };

  // Haath hatne ke baad thodi der me auto-scroll wapas
  const onDragEnd = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, resumeMs);
  };

  // Scroll position se pata karo ki kaunsa card hai
  const onScroll = (x: number) => {
    const i = Math.round(x / step);
    if (i !== idxRef.current) {
      idxRef.current = i;
      setIndex(i);
    }
  };

  return { ref, index, onDragStart, onDragEnd, onScroll };
}
