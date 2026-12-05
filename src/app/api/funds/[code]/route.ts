import { z } from "zod";
import { fail, json, requireDb } from "@/lib/api";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  units: z.coerce.number().nonnegative().max(1e9).nullable().optional(),
  investedAmount: z.coerce.number().nonnegative().max(1e12).nullable().optional(),
  benchmarkKey: z.string().max(40).nullable().optional(),
  roleLabel: z.string().trim().max(40).nullable().optional(),
});

async function codeFrom(ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  return /^\d{1,7}$/.test(code) ? Number(code) : null;
}

/** Update holdings (units / invested amount), benchmark override or label. */
export async function PATCH(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const nodb = requireDb();
  if (nodb) return nodb;
  const code = await codeFrom(ctx);
  if (!code) return fail("Invalid scheme code", 400);
  const p = PatchSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return fail("Invalid values", 400);
  const patch: Record<string, unknown> = {};
  if (p.data.units !== undefined) patch.units = p.data.units;
  if (p.data.investedAmount !== undefined) patch.invested_amount = p.data.investedAmount;
  if (p.data.roleLabel !== undefined) patch.role_label = p.data.roleLabel;
  if (p.data.benchmarkKey !== undefined) {
    if (p.data.benchmarkKey) {
      const { data: b } = await db().from("benchmarks").select("key, name").eq("key", p.data.benchmarkKey).maybeSingle();
      if (!b) return fail("Unknown benchmark", 400);
      patch.benchmark_key = b.key;
    } else patch.benchmark_key = null;
  }
  const { data, error } = await db().from("funds").update(patch).eq("scheme_code", code).select("*").maybeSingle();
  if (error) return fail(error.message, 500);
  if (!data) return fail("Fund not found", 404);
  return json({ ok: true, fund: data });
}

/** Remove a fund (soft delete: history and past reports stay intact). */
export async function DELETE(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const nodb = requireDb();
  if (nodb) return nodb;
  const code = await codeFrom(ctx);
  if (!code) return fail("Invalid scheme code", 400);
  const { data, error } = await db().from("funds").update({ is_active: false, removed_at: new Date().toISOString() })
    .eq("scheme_code", code).eq("is_active", true).select("scheme_code").maybeSingle();
  if (error) return fail(error.message, 500);
  if (!data) return fail("That fund is not in your portfolio.", 404);
  return json({ ok: true, removed: code });
}
