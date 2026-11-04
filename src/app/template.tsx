"use client";

import { motion, useReducedMotion } from "framer-motion";

/** Quick entrance on every route change. Short on purpose so navigation still feels instant. */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <>
      <motion.div aria-hidden initial={{ scaleX: 0, opacity: 1 }} animate={{ scaleX: 1, opacity: 0 }} transition={{ duration: 0.5, ease: "easeOut" }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[61] h-[2px] origin-left bg-accent" />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}>
        {children}
      </motion.div>
    </>
  );
}
