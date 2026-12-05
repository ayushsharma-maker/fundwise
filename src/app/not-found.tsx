import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-ink p-6 text-white">
      <div className="text-center">
        <p className="display text-8xl font-extrabold text-lime">404</p>
        <p className="mt-3 text-white/70">That page, fund or report doesn&apos;t exist.</p>
        <Link href="/dashboard" className="mt-6 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-bold text-ink">Back to dashboard</Link>
      </div>
    </div>
  );
}
