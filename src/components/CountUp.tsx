"use client";

import { useEffect, useRef } from "react";
import { animate, useInView } from "framer-motion";

export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const node = ref.current;
    const ctl = animate(0, value, { duration: 1.2, ease: [0.2, 0.7, 0.2, 1], onUpdate: (v) => { node.textContent = Math.round(v).toLocaleString(); } });
    return () => ctl.stop();
  }, [inView, value]);
  return <span ref={ref} className={className}>{value.toLocaleString()}</span>;
}
