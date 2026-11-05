"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, RotateCcw, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader, AdminOnly } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, Field, Input, Skeleton, Textarea } from "@/components/ui";
import { CONTENT_GROUPS, type ContentField, type ContentGroup } from "@/lib/content";
import { cn, friendlyError } from "@/lib/utils";

/** Values as edited in the form: text fields as strings, lists as one item per line. */
type Draft = Record<string, string>;

const toDraft = (f: ContentField, v: unknown) =>
  f.type === "list" ? (Array.isArray(v) ? (v as string[]) : f.default).join("\n") : typeof v === "string" ? v : f.default;

export default function AdminSiteContent() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<Record<string, unknown> | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [open, setOpen] = useState<string | null>("home");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    supabaseBrowser().from("site_content").select("key, value").then(({ data, error }: { data: { key: string; value: unknown }[] | null; error: unknown }) => {
      if (error) toast.error(friendlyError(error));
      setSaved(Object.fromEntries((data ?? []).map((r) => [r.key, r.value])));
    });
  }, []);

  useEffect(() => {
    if (!saved) return;
    setDraft(Object.fromEntries(CONTENT_GROUPS.flatMap((g) => g.fields).map((f) => [f.key, toDraft(f, saved[f.key])])));
  }, [saved]);

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return CONTENT_GROUPS;
    return CONTENT_GROUPS.filter((g) => g.title.toLowerCase().includes(t) || g.fields.some((f) => `${f.label} ${draft[f.key] ?? ""}`.toLowerCase().includes(t)));
  }, [q, draft]);

  async function saveGroup(g: ContentGroup) {
    if (!saved) return;
    const upserts: { key: string; value: unknown; updated_at: string }[] = [];
    const removals: string[] = [];
    for (const f of g.fields) {
      const raw = draft[f.key] ?? "";
      if (f.type === "list") {
        const list = raw.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => x.slice(0, f.max ?? 60));
        if (f.key === "generator.slot_names" && list.length && list.length !== 9) return toast.error("Slot names need exactly 9 lines.");
        const same = JSON.stringify(list) === JSON.stringify(f.default);
        if (!list.length || same) { if (f.key in saved) removals.push(f.key); }
        else upserts.push({ key: f.key, value: list, updated_at: new Date().toISOString() });
      } else {
        const v = raw.trim().slice(0, f.max ?? 400);
        if (!v || v === f.default) { if (f.key in saved) removals.push(f.key); }
        else upserts.push({ key: f.key, value: v, updated_at: new Date().toISOString() });
      }
    }
    setBusy(g.id);
    const sb = supabaseBrowser();
    const results = await Promise.all([
      upserts.length ? sb.from("site_content").upsert(upserts) : Promise.resolve({ error: null }),
      removals.length ? sb.from("site_content").delete().in("key", removals) : Promise.resolve({ error: null }),
    ]);
    const err = results.find((r) => r.error)?.error;
    setBusy(null);
    if (err) return toast.error(friendlyError(err));
    const next = { ...saved };
    upserts.forEach((u) => { next[u.key] = u.value; });
    removals.forEach((k) => { delete next[k]; });
    setSaved(next);
    await fetch("/api/revalidate", { method: "POST" }).catch(() => {});
    router.refresh();
    toast.success("Saved. It's live on the site now.");
  }

  if (!isAdmin) return <AdminOnly>Only admins can edit site content.</AdminOnly>;
  if (!saved) return <Skeleton className="h-96" />;

  return (
    <div className="max-w-4xl">
      <AdminHeader title="Site content">
        Change the words on the site without touching code. Leave a field as it is, or clear it, to keep the default text.
      </AdminHeader>
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input className="pl-9" placeholder="Find a page or text" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search content" />
      </div>
      <div className="flex flex-col gap-2">
        {groups.map((g) => {
          const isOpen = open === g.id || !!q.trim();
          const changed = g.fields.filter((f) => f.key in saved).length;
          return (
            <section key={g.id} className="overflow-hidden rounded-md border border-line bg-panel">
              <button onClick={() => setOpen(isOpen && !q ? null : g.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-panel2" aria-expanded={isOpen}>
                <span className="flex-1 font-display text-lg font-bold uppercase tracking-wide">{g.title}</span>
                {changed > 0 && <Chip tone="accent">{changed} edited</Chip>}
                <ChevronDown className={cn("h-5 w-5 text-muted transition-transform", isOpen && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="flex flex-col gap-4 border-t border-line p-4">
                      {g.description && <p className="text-sm text-muted">{g.description}</p>}
                      {g.fields.map((f) => {
                        const v = draft[f.key] ?? "";
                        const isDefault = v.trim() === toDraft(f, undefined).trim();
                        return (
                          <Field key={f.key} label={f.label} hint={f.hint ?? (f.type === "list" ? "One item per line." : f.max ? `${v.length}/${f.max}` : undefined)}>
                            <div className="flex items-start gap-2">
                              {f.type === "text"
                                ? <Input value={v} maxLength={f.max} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
                                : <Textarea rows={f.type === "list" ? Math.min(12, Math.max(4, v.split("\n").length + 1)) : 3} maxLength={f.type === "list" ? 4000 : f.max} value={v}
                                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} className={f.type === "list" ? "font-mono text-sm" : ""} />}
                              {!isDefault && (
                                <button type="button" title="Back to default" aria-label={`Reset ${f.label}`} onClick={() => setDraft({ ...draft, [f.key]: toDraft(f, undefined) })}
                                  className="grid h-11 w-11 shrink-0 place-items-center rounded border border-line text-muted hover:text-accent"><RotateCcw className="h-4 w-4" /></button>
                              )}
                            </div>
                          </Field>
                        );
                      })}
                      <Button onClick={() => saveGroup(g)} loading={busy === g.id} className="self-start"><Save className="h-4 w-4" />Save {g.title.toLowerCase()}</Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
      </div>
    </div>
  );
}
