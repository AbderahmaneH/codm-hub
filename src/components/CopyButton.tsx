"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function CopyButton({ text, className, label = "Copy", big }: { text: string; className?: string; label?: string; big?: boolean }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { toast.error("Couldn't copy. Select the code and copy it manually."); }
      ta.remove();
    }
    setDone(true);
    toast.success("Code copied. Paste it in Gunsmith → Import.");
    setTimeout(() => setDone(false), 1800);
  }
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${text}`}
      className={cn("inline-flex items-center justify-center gap-2 rounded border font-display font-bold uppercase tracking-[.12em] transition-colors",
        done ? "border-good/60 bg-good/10 text-good" : "border-accent/50 bg-accent/10 text-accent hover:bg-accent hover:text-[#1b1300]",
        big ? "h-12 px-6 text-base" : "h-8 px-3 text-xs", className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={done ? "y" : "n"} initial={{ scale: .4, opacity: 0, rotate: -40 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: .4, opacity: 0 }} transition={{ duration: .18 }}>
          {done ? <Check className={big ? "h-5 w-5" : "h-4 w-4"} /> : <Copy className={big ? "h-5 w-5" : "h-4 w-4"} />}
        </motion.span>
      </AnimatePresence>
      {done ? "Copied" : label}
    </button>
  );
}
