import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** True when an env var holds a real value (not empty, not a "paste-your-..." placeholder). */
export function hasRealValue(v: string | undefined): v is string {
  return Boolean(v && v.trim() && !/^paste-your|^your-|placeholder/i.test(v.trim()));
}

export function isDbConfigured(): boolean {
  return hasRealValue(process.env.SUPABASE_URL) && hasRealValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Server-only Supabase client using the service-role key (never sent to the browser). */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!hasRealValue(url) || !hasRealValue(key)) throw new Error("Supabase is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** PostgREST caps responses at 1000 rows — page through larger selects. */
export async function selectAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

/** Upsert in chunks to stay under request-size limits. */
export async function upsertChunked(table: string, rows: Record<string, unknown>[], onConflict: string, chunk = 500) {
  for (let i = 0; i < rows.length; i += chunk) {
    const { error } = await db().from(table).upsert(rows.slice(i, i + chunk), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}
