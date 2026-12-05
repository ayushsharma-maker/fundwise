"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="rounded-[var(--radius-card)] border border-down/30 bg-down/5 p-8">
      <p className="display text-3xl font-bold">Something didn&apos;t load</p>
      <p className="mt-2 max-w-xl text-sm text-ink/70">One of the data services may be slow or unavailable. Your stored data is safe. {error.digest ? `(ref ${error.digest})` : ""}</p>
      <button onClick={reset} className="mt-5 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white">Try again</button>
    </div>
  );
}
