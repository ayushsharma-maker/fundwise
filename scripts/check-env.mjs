// Verifies .env.local WITHOUT printing any secret values.
// Usage: npm run check:env
import { readFileSync } from "node:fs";

const env = {};
try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {
  console.log("✗ .env.local not found in the project folder");
  process.exit(1);
}

const isPlaceholder = (v) => !v || /^paste-your|placeholder|^your-/i.test(v);
const mask = (v) => (v ? `${v.length} characters` : "empty");
let ok = true;
const line = (pass, label, note = "") => {
  if (!pass) ok = false;
  console.log(`${pass ? "✓" : "✗"} ${label}${note ? ` — ${note}` : ""}`);
};

// 1. Format checks
line(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL ?? ""), "SUPABASE_URL format");
const sk = env.SUPABASE_SERVICE_ROLE_KEY;
line(!isPlaceholder(sk) && (/^sb_secret_/.test(sk) || /^eyJ/.test(sk)), "SUPABASE_SERVICE_ROLE_KEY present", isPlaceholder(sk) ? "still the placeholder" : mask(sk));
if (sk && /^sb_publishable_/.test(sk)) line(false, "SUPABASE_SERVICE_ROLE_KEY", "this is the PUBLISHABLE key — paste the SECRET key instead");
const gk = env.GEMINI_API_KEY;
line(!isPlaceholder(gk) && gk.length > 20, "GEMINI_API_KEY present", isPlaceholder(gk) ? "still the placeholder" : mask(gk));
line(!isPlaceholder(env.CRON_SECRET) && env.CRON_SECRET.length >= 24, "CRON_SECRET present", mask(env.CRON_SECRET));

// 2. Live checks
if (!isPlaceholder(sk)) {
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/funds?select=scheme_code&is_active=eq.true`, {
      headers: { apikey: sk, Authorization: `Bearer ${sk}` },
    });
    const body = await r.json().catch(() => null);
    line(r.ok && Array.isArray(body), "Supabase connection (secret key can read the funds table)", r.ok ? `${body.length} active funds` : `HTTP ${r.status}`);
  } catch (e) {
    line(false, "Supabase connection", e.message);
  }
}
if (!isPlaceholder(gk)) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": gk },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with the single word OK." }] }] }),
    });
    const j = await r.json().catch(() => ({}));
    line(r.ok, `Gemini API (${model})`, r.ok ? "responded" : `HTTP ${r.status} ${j?.error?.status ?? ""}`);
  } catch (e) {
    line(false, "Gemini API", e.message);
  }
}

console.log(ok ? "\nAll good — FUNDWISE is configured." : "\nSome checks failed — see the ✗ lines above.");
process.exit(ok ? 0 : 1);
