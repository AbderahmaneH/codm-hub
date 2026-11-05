import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

/** Called by the dashboard after saving settings or content, so changes show at once. Admins only. */
export async function POST() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { data: profile } = await sb.from("profiles").select("role, banned").eq("id", user.id).maybeSingle();
  if (!profile || profile.banned || profile.role !== "admin") return NextResponse.json({ ok: false }, { status: 403 });
  revalidateTag("site");
  return NextResponse.json({ ok: true });
}
