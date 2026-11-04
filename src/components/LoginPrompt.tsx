"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn } from "lucide-react";

export function LoginPrompt({ action }: { action: string }) {
  const path = usePathname();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-panel px-4 py-3">
      <p className="text-sm text-muted"><LogIn className="mr-2 inline h-4 w-4 text-accent" />Log in or create a free account to {action}.</p>
      <div className="flex gap-2">
        <Link href={`/login?next=${encodeURIComponent(path)}`} className="rounded border border-line px-3 py-1.5 font-display text-xs font-bold uppercase tracking-[.12em] hover:border-accent/50">Log in</Link>
        <Link href="/signup" className="rounded bg-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-[.12em] text-[#1b1300]">Sign up</Link>
      </div>
    </div>
  );
}
