"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BackButton } from "./BackButton";

/**
 * Phones only: a slim top bar (back arrow, brand, account button) and a tab bar along the bottom
 * with the four most-used pages plus "More", which opens every other link.
 */
export function MobileMenu({ brand, account, children }: { brand: ReactNode; account: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  // Close after moving to another page. (Adjusting state during render is React's recommended
  // way to reset state when a value changes.)
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <TopBar brand={brand} account={account} back />
      <TabBar path={path} open={open} onMore={() => setOpen((o) => !o)}>
        {children}
      </TabBar>
    </>
  );
}

/** The same bars, shown for a moment while the page loads. */
export function MobileMenuFallback({ brand }: { brand: ReactNode }) {
  return (
    <>
      <TopBar brand={brand} />
      <TabBar path={null} open={false} />
    </>
  );
}

function TopBar({ brand, account, back }: { brand: ReactNode; account?: ReactNode; back?: boolean }) {
  return (
    <header className="sticky top-0 z-20 bg-brand text-white md:hidden">
      <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-2">
        <div className="flex min-w-0 items-center gap-1 [&_.brand-sub]:hidden min-[360px]:[&_.brand-sub]:block">
          {back && <BackButton tone="dark" />}
          {brand}
        </div>
        <div className="flex shrink-0 items-center">{account}</div>
      </div>
    </header>
  );
}

const TABS: { href: string; label: string; icon: ReactNode }[] = [
  { href: "/", label: "Home", icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /> },
  {
    href: "/calendar",
    label: "Calendar",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    href: "/dues",
    label: "Dues",
    icon: (
      <>
        <rect x="2.5" y="6" width="19" height="13" rx="2" />
        <path d="M2.5 10.5h19M6.5 15h4" />
      </>
    ),
  },
  {
    href: "/meetings",
    label: "Meetings",
    icon: (
      <>
        <path d="M6 3h9l4 4v14H6z" />
        <path d="M14 3v5h5M9 12h7M9 16h7" />
      </>
    ),
  },
];

function isActive(path: string | null, href: string) {
  if (path === null) return false;
  return href === "/" ? path === "/" : path.startsWith(href);
}

function TabBar({ path, open, onMore, children }: { path: string | null; open: boolean; onMore?: () => void; children?: ReactNode }) {
  // "More" lights up on any page that isn't one of the four tabs.
  const onOtherPage = path !== null && !TABS.some((t) => isActive(path, t.href));
  const tab = "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold";
  return (
    <div className="md:hidden">
      {open && (
        <>
          <button type="button" aria-label="Close menu" onClick={onMore} className="fixed inset-0 z-30 bg-brand/40" />
          <div
            id="more-menu"
            className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 flex max-h-[70dvh] flex-col gap-4 overflow-y-auto rounded-t-2xl bg-brand px-4 pb-4 pt-3 text-white"
          >
            {children}
          </div>
        </>
      )}
      <nav
        aria-label="Quick links"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-brand-mid bg-brand pb-[env(safe-area-inset-bottom)] text-[#d9ccea]"
      >
        {TABS.map((t) => {
          const active = !open && isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={`${tab} ${active ? "text-gold" : ""}`}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
                {t.icon}
              </svg>
              {t.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          aria-expanded={open}
          aria-controls="more-menu"
          className={`${tab} ${open || onOtherPage ? "text-gold" : ""}`}
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
          {open ? "Close" : "More"}
        </button>
      </nav>
    </div>
  );
}
