import { z } from "zod";
import { fail, json, requireDb } from "@/lib/api";
import { db } from "@/lib/supabase";
import { onboardFund } from "@/lib/pipeline";
import { fetchSchemeHistory } from "@/lib/sources/mfapi";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_FUNDS = 12;

export async function GET() {
  const nodb = requireDb();
  if (nodb) return nodb;
  const { data, error } = await db().from("funds").select("*").eq("is_active", true).order("display_order");
  if (error) return fail(error.message, 500);
  return json({ funds: data });
}

const AddSchema = z.object({
  schemeCode: z.coerce.number().int().positive().max(9_999_999),
  units: z.coerce.number().nonnegative().max(1e9).optional().nullable(),
  investedAmount: z.coerce.number().nonnegative().max(1e12).optional().nullable(),
  roleLabel: z.string().trim().max(40).optional().nullable(),
});

/** Add (or re-activate) a fund by scheme code. No code changes required. */
export async function POST(req: Request) {
  const nodb = requireDb();
  if (nodb) return nodb;
  const parsed = AddSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return fail("Enter a valid numeric scheme code.", 400);
  const { schemeCode, units, investedAmount, roleLabel } = parsed.data;

  const { data: existing } = await db().from("funds").select("scheme_code, is_active").eq("scheme_code", schemeCode).maybeSingle();
  if (existing?.is_active) return fail("This fund is already in your portfolio.", 409);
  const { count } = await db().from("funds").select("scheme_code", { count: "exact", head: true }).eq("is_active", true);
  if ((count ?? 0) >= MAX_FUNDS) return fail(`You can track up to ${MAX_FUNDS} funds. Remove one first.`, 400);

  const h = await fetchSchemeHistory(schemeCode).catch(() => null);
  if (!h) return fail(`Scheme code ${schemeCode} was not found on AMFI/MFAPI.`, 404);

  const { data: maxRow } = await db().from("funds").select("display_order").order("display_order", { ascending: false }).limit(1);
  const row = {
    scheme_code: schemeCode,
    scheme_name: h.meta.schemeName,
    fund_house: h.meta.fundHouse,
    amfi_category: h.meta.schemeCategory,
    role_label: roleLabel || null,
    units: units ?? null,
    invested_amount: investedAmount ?? null,
    is_active: true,
    removed_at: null,
    benchmark_key: null,
    benchmark_stated: null,
    display_order: (maxRow?.[0]?.display_order ?? 0) + 1,
    added_at: new Date().toISOString(),
  };
  const { error } = await db().from("funds").upsert(row, { onConflict: "scheme_code" });
  if (error) return fail(error.message, 500);
  try {
    const r = await onboardFund(schemeCode);
    return json({ ok: true, fund: { scheme_code: schemeCode, scheme_name: r.fund.scheme_name, benchmark_key: r.fund.benchmark_key, peer_group_key: r.fund.peer_group_key }, notes: r.notes }, 201);
  } catch (e) {
    return json({ ok: true, fund: row, notes: [`Added, but initial data load failed: ${e instanceof Error ? e.message : e}. Use “Refresh data”.`] }, 201);
  }
}
