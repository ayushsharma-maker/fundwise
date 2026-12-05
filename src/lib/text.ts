// Pure text helpers (no server-only imports so they are unit-testable).
export function countSentences(text: string): number {
  // Split on ., !, ? followed by space/end, ignoring decimals like 1.25 and abbreviations like "vs." / "Rs."
  const cleaned = text
    .replace(/(\d)\.(\d)/g, "$1<dot>$2")
    .replace(/\b(vs|Rs|approx|e\.g|i\.e|etc|Mr|Ms|Dr|Inc|Ltd|U\.S)\./gi, "$1<dot>");
  return cleaned.split(/[.!?](?:\s+|$)/).map((s) => s.trim()).filter(Boolean).length;
}
