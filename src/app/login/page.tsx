"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field, Input } from "@/components/ui";
import { friendlyError } from "@/lib/utils";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextRaw = params.get("next") || "/";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [error, setError] = useState(params.get("error") === "link" ? "That link is invalid or expired. Try again." : "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const sb = supabaseBrowser();
    if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` });
      setBusy(false);
      if (error) setError(friendlyError(error)); else toast.success("If that email has an account, a reset link is on its way.");
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(/Email not confirmed/i.test(error.message) ? "Confirm your email first. Check your inbox for the link."
        : /Invalid login/i.test(error.message) ? "Wrong email or password." : friendlyError(error));
      return;
    }
    toast.success("Welcome back.");
    router.push(next);
    router.refresh();
  }

  return (
    <AuthShell eyebrow={mode === "login" ? "Deploy" : "Recover access"} title={mode === "login" ? "Log in" : "Reset password"}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {mode === "login" && (
          <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        )}
        {error && <p className="rounded border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad" role="alert">{error}</p>}
        <Button type="submit" size="lg" loading={busy}>{mode === "login" ? "Log in" : "Send reset link"}</Button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button type="button" className="text-muted hover:text-fg" onClick={() => { setMode(mode === "login" ? "forgot" : "login"); setError(""); }}>
            {mode === "login" ? "Forgot password?" : "Back to log in"}
          </button>
          <Link href="/signup" className="text-accent hover:underline">Create an account</Link>
        </div>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
