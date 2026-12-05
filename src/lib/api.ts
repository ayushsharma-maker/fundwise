import "server-only";
import { NextResponse } from "next/server";
import { db, isDbConfigured } from "./supabase";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

export function requireDb() {
  return isDbConfigured() ? null : fail("Database is not configured on the server.", 503);
}

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

/** Simple abuse guard for public write endpoints: has `job` started within `seconds`? */
export async function recentlyRan(jobs: string[], seconds: number): Promise<boolean> {
  const since = new Date(Date.now() - seconds * 1000).toISOString();
  const { data } = await db().from("job_runs").select("id").in("job", jobs).gte("started_at", since).limit(1);
  return Boolean(data?.length);
}

export async function lastFinished(jobs: string[]): Promise<string | null> {
  const { data } = await db().from("job_runs").select("finished_at").in("job", jobs).in("status", ["success", "partial"])
    .not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1);
  return data?.[0]?.finished_at ?? null;
}
