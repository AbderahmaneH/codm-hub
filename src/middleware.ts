import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only routes the server renders with the session. Everything else talks to Supabase from the
  // browser, so running auth here on every page change only slowed navigation down.
  matcher: ["/admin/:path*", "/profile/:path*"],
};
