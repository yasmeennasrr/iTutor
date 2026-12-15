"use client";

import { createBrowserClient } from "@supabase/ssr";
import { API_BASE_URL } from "@/lib/api";
import { getSupabasePublicEnv } from "./env";

function createDataApiFetch(supabaseUrl: string): typeof fetch {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  const browserFetch = globalThis.fetch.bind(globalThis);

  return async (input, init) => {
    const inputUrl = input instanceof Request ? input.url : input instanceof URL ? input.toString() : input;
    const source = new URL(inputUrl);
    if (source.origin !== supabaseOrigin || !source.pathname.startsWith("/rest/v1/")) {
      return browserFetch(input, init);
    }

    const request = new Request(input, init);
    const postgrestPath = source.pathname.slice("/rest/v1/".length);
    const [resource, resourceName] = postgrestPath.split("/");
    const endpoint = resource === "rpc" && resourceName
      ? `/api/v1/rpc/${encodeURIComponent(resourceName)}`
      : `/api/v1/data/${encodeURIComponent(resource)}`;
    const target = `${API_BASE_URL}${endpoint}${source.search}`;
    const headers = new Headers(request.headers);
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.clone().arrayBuffer();

    return browserFetch(target, {
      method: request.method,
      headers,
      body,
      signal: request.signal,
      credentials: "omit",
      redirect: "manual",
    });
  };
}

export function createClient() {
  const { url, key } = getSupabasePublicEnv();
  return createBrowserClient(url, key, { global: { fetch: createDataApiFetch(url) } });
}
