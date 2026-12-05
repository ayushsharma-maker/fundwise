import { json } from "@/lib/api";
import { getSystemStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

/** Configuration + data freshness (no secrets are returned). */
export async function GET() {
  return json(await getSystemStatus());
}
