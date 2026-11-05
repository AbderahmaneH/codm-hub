"use client";

import { createContext, useContext, useMemo } from "react";
import type { SiteSettings } from "@/lib/types";
import { DEFAULT_SITE } from "@/lib/constants";
import { readList, readText, type ContentMap } from "@/lib/content";

const Ctx = createContext<{ site: SiteSettings; content: ContentMap }>({ site: DEFAULT_SITE, content: {} });

export function SiteProvider({ value, content = {}, children }: { value: SiteSettings; content?: ContentMap; children: React.ReactNode }) {
  const v = useMemo(() => ({ site: value, content }), [value, content]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export const useSite = () => useContext(Ctx).site;

/** Admin-editable text (Dashboard → Site content), falling back to the defaults in lib/content.ts. */
export function useContent() {
  const { content } = useContext(Ctx);
  return useMemo(() => ({
    text: (key: string) => readText(content, key),
    list: (key: string) => readList(content, key),
    /** The admin's saved text, or null if they haven't changed it. */
    saved: (key: string) => { const v = content[key]; return typeof v === "string" && v.trim() ? v : null; },
  }), [content]);
}
