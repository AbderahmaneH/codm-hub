import { createClient } from "@supabase/supabase-js";

/** Cookie-less server client for public data (site settings). Responses are cached for 60 seconds. */
export function supabasePublic() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, next: { revalidate: 60 } } as RequestInit) },
  });
}
