import { cx } from "./ui";

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span className={cx("display inline-flex items-center gap-2 text-[22px] font-extrabold tracking-tight", dark ? "text-white" : "text-ink", className)}>
      <span aria-hidden className="relative grid h-7 w-7 place-items-center rounded-full bg-lime">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#0b0c0b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 16l5-5 4 3 7-8" />
        </svg>
      </span>
      fundwise
    </span>
  );
}
