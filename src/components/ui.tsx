"use client";

import { forwardRef, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Scramble } from "./Fx";
import { useContent } from "./SiteProvider";

type BtnVariant = "primary" | "ghost" | "outline" | "danger";
const btnBase = "relative inline-flex items-center justify-center gap-2 overflow-hidden rounded font-display font-bold uppercase tracking-[.12em] transition-all disabled:cursor-not-allowed disabled:opacity-50 select-none";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-accent text-[#1b1300] hover:brightness-110 shadow-[0_0_0_0_rgba(255,178,28,0)] hover:shadow-[0_0_24px_-4px_rgba(255,178,28,.55)]",
  outline: "border border-line bg-panel2 text-fg hover:border-accent/60 hover:text-accent",
  ghost: "text-muted hover:text-fg hover:bg-panel2",
  danger: "border border-bad/40 text-bad hover:bg-bad/10",
};
const btnSizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant; size?: keyof typeof btnSizes; loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, ...rest }, ref,
) {
  return (
    <button ref={ref} className={cn(btnBase, btnVariants[variant], btnSizes[size], className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

export function LinkButton({ href, variant = "primary", size = "md", className, children }: {
  href: string; variant?: BtnVariant; size?: keyof typeof btnSizes; className?: string; children: React.ReactNode;
}) {
  return <Link href={href} className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}>{children}</Link>;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn("field", className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn("field min-h-[96px] resize-y", className)} {...p} />;
});
export function Select({ options, className, placeholder, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { options: (string | { value: string | number; label: string })[]; placeholder?: string }) {
  return (
    <select className={cn("field appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 stroke=%22%23929b83%22 stroke-width=%221.6%22 fill=%22none%22/></svg>')] bg-[length:12px_8px] bg-[right_12px_center] bg-no-repeat pr-9", className)} {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => typeof o === "string"
        ? <option key={o} value={o}>{o}</option>
        : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Chip({ tone = "muted", children, className }: { tone?: "muted" | "accent" | "good" | "bad" | "info" | "heat"; children: React.ReactNode; className?: string }) {
  const tones = {
    muted: "",
    accent: "border-accent/45 bg-accent/10 text-accent",
    good: "border-good/45 text-good",
    bad: "border-bad/45 text-bad",
    info: "border-info/45 text-info",
    heat: "border-heat/50 bg-heat/10 text-heat",
  };
  return <span className={cn("chip", tones[tone], className)}>{children}</span>;
}

/** `page` links the header to Dashboard → Site content (page.<id>.*); saved text replaces the props. */
export function PageHeader({ page, eyebrow, title, children, actions }: { page?: string; eyebrow: string; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  const c = useContent();
  if (page) {
    eyebrow = c.saved(`page.${page}.eyebrow`) ?? eyebrow;
    title = c.saved(`page.${page}.title`) ?? title;
    children = c.saved(`page.${page}.intro`) ?? children;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45, ease: [.2, .7, .2, 1] }}
      className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"
    >
      <div className="flex max-w-2xl flex-col gap-3">
        <span className="eyebrow flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-accent" />{eyebrow}</span>
        <h1 className="h-display text-4xl sm:text-5xl"><Scramble text={title} /></h1>
        {children && <p className="text-[17px] leading-relaxed text-muted">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </motion.div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-3 rounded-md border border-dashed border-line px-6 py-12 text-center">
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden className="text-line">
        <circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M20 2v10M20 28v10M2 20h10M28 20h10" stroke="currentColor" strokeWidth="2" />
      </svg>
      <p className="font-display text-xl font-bold uppercase tracking-wider">{title}</p>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-md bg-panel", className)}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[.04] to-transparent" />
    </div>
  );
}

export function SkeletonGrid({ n = 6, h = "h-64" }: { n?: number; h?: string }) {
  return <>{Array.from({ length: n }).map((_, i) => <Skeleton key={i} className={h} />)}</>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div role="dialog" aria-modal="true" aria-label={title}
            className={cn("bracket max-h-[92dvh] w-full overflow-y-auto border border-line bg-panel p-5 sm:p-6", wide ? "sm:max-w-3xl" : "sm:max-w-xl")}
            initial={{ y: 40, opacity: 0, scale: .98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}>
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="h-display text-2xl">{title}</h2>
              <button onClick={onClose} className="rounded p-1.5 text-muted hover:bg-panel2 hover:text-fg" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Two-tap confirm for destructive actions (no browser dialogs). */
export function ConfirmButton({ onConfirm, children = "Delete", size = "sm" }: { onConfirm: () => unknown; children?: React.ReactNode; size?: "sm" | "md" }) {
  return <ConfirmInner onConfirm={onConfirm} size={size}>{children}</ConfirmInner>;
}
function ConfirmInner({ onConfirm, children, size }: { onConfirm: () => unknown; children: React.ReactNode; size: "sm" | "md" }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return (
    <Button variant="danger" size={size} loading={busy} onClick={async () => {
      if (!armed) { setArmed(true); return; }
      setBusy(true); try { await onConfirm(); } finally { setBusy(false); setArmed(false); }
    }}>{armed ? "Tap again to confirm" : children}</Button>
  );
}
