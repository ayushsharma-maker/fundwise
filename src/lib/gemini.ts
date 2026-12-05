import "server-only";
// Gemini Flash integration (server-side only). Receives pre-computed numbers,
// returns structured JSON validated with zod.
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { VERDICTS } from "./returns";
import { countSentences } from "./text";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** Tried in order if the configured model is retired (404) or unavailable. */
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-3.5-flash"];

export function isGeminiConfigured() {
  const k = process.env.GEMINI_API_KEY?.trim();
  return Boolean(k && !/^paste-your|placeholder/i.test(k));
}

export const ReportSchema = z.object({
  market_summary: z.string().min(20).max(700),
  funds: z.array(
    z.object({
      scheme_code: z.number().int(),
      summary: z.string().min(40).max(900),
    }),
  ),
  overall_verdict: z.enum(VERDICTS as [string, ...string[]]),
  overall_reason: z.string().min(20).max(600),
});
export type GeminiReport = z.infer<typeof ReportSchema>;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    market_summary: { type: Type.STRING, description: "2 short plain-language sentences on how Indian markets moved this week." },
    funds: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          scheme_code: { type: Type.INTEGER },
          summary: { type: Type.STRING, description: "Exactly three sentences: (1) performance, (2) vs benchmark/category, (3) market events that may explain the gap." },
        },
        required: ["scheme_code", "summary"],
        propertyOrdering: ["scheme_code", "summary"],
      },
    },
    overall_verdict: { type: Type.STRING, enum: [...VERDICTS] },
    overall_reason: { type: Type.STRING, description: "One or two sentences naming the specific fund(s) and numbers behind the verdict." },
  },
  required: ["market_summary", "funds", "overall_verdict", "overall_reason"],
  propertyOrdering: ["market_summary", "funds", "overall_verdict", "overall_reason"],
};

export const SYSTEM_PROMPT = `You are FUNDWISE, writing Meera's Saturday-morning mutual fund report.
Meera is 28, not a finance professional, and wants plain language with no jargon.

STRICT RULES
1. Use ONLY the numbers in the JSON input. Never calculate, estimate or invent figures. Quote percentages exactly as given (they are already rounded).
2. For every fund write EXACTLY THREE sentences:
   - Sentence 1: how the fund did this week (and this month if useful).
   - Sentence 2: how that compares with its benchmark (call it "its yardstick index" or name it) and/or the category average. If benchmark data is unavailable, say so briefly and use the category average.
   - Sentence 3: which market movement or news item from the input may help explain the gap. Use correlation language ("coincided with", "likely reflects", "moved in line with"). Never claim certainty about causes. If nothing in the input plausibly explains it, say the gap looks fund-specific or too small to matter.
3. Distinguish a broad market move (the whole category/index fell too) from a fund-specific move (the fund lagged its yardstick).
4. Avoid jargon: no "alpha", "beta", "drawdown", "TRI", "basis points". Explain simply.
5. No buy/sell/switch instructions and no predictions. This is information, not personalised advice.
6. overall_verdict must be exactly one of: "No action needed", "One fund worth watching", "Consider reviewing your allocation". Use the recommended_verdict from the input (computed by FUNDWISE's rules) and give a specific reason naming the fund(s) and figures.
7. Return one entry in "funds" for every fund in the input, using the same scheme_code.`;

export async function generateReportWithGemini(input: unknown, expectedCodes: number[]): Promise<{ report: GeminiReport; raw: unknown; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !isGeminiConfigured()) throw new Error("GEMINI_API_KEY is not configured");
  const ai = new GoogleGenAI({ apiKey: key });
  let lastErr = "";
  const models = [GEMINI_MODEL, ...FALLBACK_MODELS.filter((m) => m !== GEMINI_MODEL)];
  let mi = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const model = models[mi];
    const correction = attempt > 0 ? `\n\nYour previous answer was rejected: ${lastErr}. Fix it and follow the rules exactly.` : "";
    let res;
    try {
      res = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: `Here is this week's data as JSON:\n${JSON.stringify(input)}${correction}` }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.3,
        maxOutputTokens: 8192,
      },
    });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      lastErr = `${model}: ${msg.slice(0, 200)}`;
      if (/404|not found|no longer available|unavailable|503/i.test(msg) && mi < models.length - 1) mi++;
      continue;
    }
    const text = res.text ?? "";
    try {
      const parsed = ReportSchema.parse(JSON.parse(text));
      const codes = new Set(parsed.funds.map((f) => f.scheme_code));
      const missing = expectedCodes.filter((c) => !codes.has(c));
      if (missing.length) throw new Error(`missing funds ${missing.join(",")}`);
      const bad = parsed.funds.filter((f) => countSentences(f.summary) !== 3);
      if (bad.length) throw new Error(`summaries for ${bad.map((b) => b.scheme_code).join(",")} were not exactly three sentences`);
      return { report: parsed, raw: JSON.parse(text), model };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`Gemini output failed validation after 3 attempts: ${lastErr}`);
}
