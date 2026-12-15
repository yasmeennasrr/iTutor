import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { FastifyRequest } from "fastify";

export class ApiError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
  }
}

function createSupabaseClient(accessToken?: string): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new ApiError(503, "The API database connection is not configured.");

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined,
  });
}

export function publicDatabase(): SupabaseClient {
  return createSupabaseClient();
}

export async function authenticatedDatabase(request: FastifyRequest): Promise<{ db: SupabaseClient; user: User }> {
  const authorization = request.headers.authorization;
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ApiError(401, "A valid sign-in token is required.");

  const db = createSupabaseClient(match[1]);
  const { data, error } = await db.auth.getUser(match[1]);
  if (error || !data.user) throw new ApiError(401, "The sign-in token is invalid or expired.");
  return { db, user: data.user };
}