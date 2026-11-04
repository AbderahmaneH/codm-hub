"use client";

import { createContext, useContext } from "react";
import type { SiteSettings } from "@/lib/types";
import { DEFAULT_SITE } from "@/lib/constants";

const Ctx = createContext<SiteSettings>(DEFAULT_SITE);

export function SiteProvider({ value, children }: { value: SiteSettings; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSite = () => useContext(Ctx);
