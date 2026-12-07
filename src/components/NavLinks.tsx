"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/announcements", label: "Announcements" },
  { href: "/calendar", label: "Calendar" },
  { href: "/attendance", label: "Attendance" },
  { href: "/hours", label: "Volunteer hours" },
  { href: "/dues", label: "Dues" },
  { href: "/eboard", label: "E-board" },
];

/** Highlights the current page. Reads the URL, so it sits behind <Suspense> in the layout. */
export function NavLinks() {
  return <NavList path={usePathname()} />;
}

/** The same links with nothing highlighted, shown for a moment while the page loads. */
export function NavLinksFallback() {
  return <NavList path={null} />;
}

function NavList({ path }: { path: string | null }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {LINKS.map((l) => {
        const active = path !== null && (l.href === "/" ? path === "/" : path.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold ${
              active ? "bg-gold text-brand" : "text-white hover:bg-brand-mid"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
