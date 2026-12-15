import { API_BASE_URL } from "../api.js";
import { getFeatureApiPath } from "./feature-routes.js";

export function createDataApiFetch(
  supabaseUrl: string,
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
): typeof fetch {
  const supabaseOrigin = new URL(supabaseUrl).origin;

  return async (input, init) => {
    const inputUrl = input instanceof Request ? input.url : input instanceof URL ? input.toString() : input;
    const source = new URL(inputUrl);
    if (source.origin !== supabaseOrigin) return fetcher(input, init);

    const endpoint = getFeatureApiPath(source.pathname);
    if (!endpoint) return fetcher(input, init);

    const request = new Request(input, init);
    const target = API_BASE_URL + endpoint + source.search;
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.clone().arrayBuffer();

    return fetcher(target, {
      method: request.method,
      headers: request.headers,
      body,
      signal: request.signal,
      credentials: "omit",
      redirect: "manual",
    });
  };
}
