"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field, Input } from "@/components/ui";
import { friendlyError } from "@/lib/utils";

export default function SignupPage() {
  const router = useRouter();
  const [f, setF] = useState({ username: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const username = f.username.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return setError("Username must be 3–20 characters: letters, numbers or underscores.");
    if (f.password.length < 8) return setError("Password must be at least 8 characters.");
    if (f.password !== f.confirm) return setError("Passwords don't match.");
    setBusy(true);
    const sb = supabaseBrowser();
    const { data: taken } = await sb.from("profiles").select("id").ilike("username", username).maybeSingle();
    if (taken) { setBusy(false); return setError("That username is taken. Pick another one."); }
    const { data, error } = await sb.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: { data: { username }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/profile` },
    });
    setBusy(false);
    if (error) return setError(/already registered/i.test(error.message) ? "An account with this email already exists. Log in instead." : friendlyError(error));
    if (data.session) { toast.success("Account created. Set up your player card."); router.push("/profile"); router.refresh(); }
    else setSent(true);
  }

  if (sent) {
    return (
      <AuthShell eyebrow="Almost there" title="Check your email">
        <div className="flex flex-col gap-4">
          <MailCheck className="h-10 w-10 text-accent" />
          <p className="text-muted">We sent a confirmation link to <b className="text-fg">{f.email}</b>. Open it to activate your account, then set up your player card.</p>
          <Link href="/login" className="text-accent hover:underline">Back to log in</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell eyebrow="Enlist" title="Create account">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Username" hint="Shown on everything you post. Letters, numbers and _ only."><Input required autoComplete="username" maxLength={20} value={f.username} onChange={set("username")} /></Field>
        <Field label="Email"><Input type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password"><Input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set("password")} /></Field>
          <Field label="Confirm"><Input type="password" required minLength={8} autoComplete="new-password" value={f.confirm} onChange={set("confirm")} /></Field>
        </div>
        {error && <p className="rounded border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad" role="alert">{error}</p>}
        <Button type="submit" size="lg" loading={busy}>Create account</Button>
        <p className="text-sm text-muted">Already have an account? <Link href="/login" className="text-accent hover:underline">Log in</Link></p>
      </form>
    </AuthShell>
  );
}
