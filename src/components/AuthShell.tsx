"use client";

import { motion } from "framer-motion";
import { HeroCanvas } from "./HeroCanvas";

export function AuthShell({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <div className="relative -mt-16 min-h-[100dvh] overflow-hidden pt-16">
      <div className="grid-bg absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />
      <HeroCanvas className="absolute inset-0 h-full w-full opacity-60" />
      <div className="wrap relative flex justify-center py-16 sm:py-24">
        <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
          className="bracket w-full max-w-md border border-line bg-panel/95 p-6 backdrop-blur sm:p-8">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="h-display mt-2 text-4xl">{title}</h1>
          <div className="mt-6">{children}</div>
        </motion.div>
      </div>
    </div>
  );
}
