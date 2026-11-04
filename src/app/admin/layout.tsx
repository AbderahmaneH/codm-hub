import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: profile } = await sb.from("profiles").select("role, banned, username").eq("id", user.id).maybeSingle();
  if (!profile || profile.banned || profile.role === "user") redirect("/");
  return <AdminShell role={profile.role} username={profile.username}>{children}</AdminShell>;
}
