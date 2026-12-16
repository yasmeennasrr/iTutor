"use client";

import { createBrowserClient } from "@supabase/ssr";
import { createDataApiFetch } from "./data-api-fetch";
import { getSupabasePublicEnv } from "./env";

export function createClient() {
  const { url, key } = getSupabasePublicEnv();
  return createBrowserClient(url, key, { global: { fetch: createDataApiFetch(url) } });
}
