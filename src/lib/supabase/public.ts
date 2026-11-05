import { createClient } from "@supabase/supabase-js";

/** Cookie-less server client for public data (site settings, site content). Cached for 60 seconds
 * under the "site" tag, which /api/revalidate clears right after an admin saves. */
export function supabasePublic() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, next: { revalidate: 60, tags: ["site"] } } as RequestInit) },
  });
}
