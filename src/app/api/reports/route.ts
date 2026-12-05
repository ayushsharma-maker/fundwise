import { json, requireDb } from "@/lib/api";
import { listReports } from "@/lib/reports";

export const dynamic = "force-dynamic";

export async function GET() {
  const nodb = requireDb();
  if (nodb) return nodb;
  return json({ reports: await listReports() });
}
