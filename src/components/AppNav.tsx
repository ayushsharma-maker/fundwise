"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Wallet, Scale, Globe2, FileText, Settings2 } from "lucide-react";
import { Logo } from "./Logo";
import { cx } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/funds", label: "My funds", icon: Wallet },
  { href: "/benchmarks", label: "Benchmarks", icon: Scale },
  { href: "/market", label: "Market", icon: Globe2 },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col bg-ink p-5 text-white lg:flex">
      <Link href="/" className="px-2 py-1"><Logo dark /></Link>
      <nav className="mt-10 flex flex-col gap-1" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
                active ? "bg-lime text-ink" : "text-white/70 hover:bg-white/8 hover:text-white",
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto rounded-3xl bg-charcoal p-4 text-xs leading-relaxed text-white/60">
        <p className="font-bold text-white">For information only</p>
        FUNDWISE explains performance. It is not investment advice.
      </div>
    </aside>
  );
}

export function MobileNav() {
  const path = usePathname();
  const items = NAV.filter((n) => n.href !== "/settings");
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between rounded-full bg-ink p-1.5 shadow-2xl lg:hidden">
      {items.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={cx("grid h-12 flex-1 place-items-center rounded-full transition-colors", active ? "bg-lime text-ink" : "text-white/70")}
          >
            <Icon className="h-5 w-5" strokeWidth={2.2} />
            <span className="sr-only">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileTop() {
  return (
    <div className="flex items-center justify-between px-4 pt-4 lg:hidden">
      <Link href="/"><Logo /></Link>
      <Link href="/settings" aria-label="Settings" className="grid h-10 w-10 place-items-center rounded-full border border-line bg-card">
        <Settings2 className="h-[18px] w-[18px]" />
      </Link>
    </div>
  );
}
