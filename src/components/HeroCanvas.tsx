"use client";

import { useEffect, useRef } from "react";

/** Animated radar sweep with drifting contacts — drawn on canvas, paused when off-screen or reduced motion. */
export function HeroCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, angle = 0, visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const blips = Array.from({ length: 16 }, () => ({ r: 0.15 + Math.random() * 0.8, a: Math.random() * Math.PI * 2, life: 0, drift: (Math.random() - 0.5) * 0.002 }));

    function resize() {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function frame() {
      const cx = w * 0.72, cy = h * 0.5, R = Math.max(w, h) * 0.55;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,178,28,0.10)"; ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(cx, cy, (R / 5) * i, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

      const grad = "createConicGradient" in ctx ? ctx.createConicGradient(angle - 0.9, cx, cy) : null;
      if (grad) {
        grad.addColorStop(0, "rgba(255,178,28,0)");
        grad.addColorStop(0.14, "rgba(255,178,28,0.20)");
        grad.addColorStop(0.145, "rgba(255,178,28,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      }
      for (const b of blips) {
        b.a += b.drift;
        const diff = ((angle - b.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (diff < 0.05) b.life = 1;
        b.life *= 0.985;
        if (b.life > 0.02) {
          const x = cx + Math.cos(b.a) * b.r * R, y = cy + Math.sin(b.a) * b.r * R;
          ctx.fillStyle = `rgba(255,106,61,${b.life})`;
          ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(255,106,61,${b.life * 0.5})`;
          ctx.beginPath(); ctx.arc(x, y, 3 + (1 - b.life) * 14, 0, Math.PI * 2); ctx.stroke();
        }
      }
      angle = (angle + 0.012) % (Math.PI * 2);
      if (!reduce && visible) raf = requestAnimationFrame(frame);
    }
    resize();
    frame();
    const ro = new ResizeObserver(() => { resize(); if (reduce) frame(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
