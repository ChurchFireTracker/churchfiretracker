"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/", label: "Globe" },
  { href: "/stats/", label: "Stats" },
  { href: "/methodology/", label: "Methodology" },
  { href: "/data/", label: "Data" },
  { href: "/about/", label: "About" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <Link className="brand" href="/">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-small.svg" width={36} height={36} alt="" />
        <span className="brand-word">ChurchFireTracker</span>
      </Link>
      <nav className="nav" aria-label="Primary">
        {LINKS.map((link) => {
          const current =
            link.href === "/"
              ? pathname === "/"
              : pathname === link.href || pathname === link.href.slice(0, -1);
          return (
            <Link key={link.href} href={link.href} aria-current={current ? "page" : undefined}>
              {link.label}
            </Link>
          );
        })}
        <ThemeToggle />
      </nav>
    </header>
  );
}
