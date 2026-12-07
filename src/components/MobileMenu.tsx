"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BackButton } from "./BackButton";

/** Phone-only top bar: the brand on the left; the account button and a Menu button (opens the links) on the right. */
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
    <MobileBar brand={brand} account={account} back open={open} onToggle={() => setOpen((o) => !o)}>
      {children}
    </MobileBar>
  );
}

/** The same bar, closed, shown for a moment while the page loads. */
export function MobileMenuFallback({ brand }: { brand: ReactNode }) {
  return <MobileBar brand={brand} open={false} />;
}

function MobileBar({
  brand,
  account,
  back,
  open,
  onToggle,
  children,
}: {
  brand: ReactNode;
  account?: ReactNode;
  back?: boolean;
  open: boolean;
  onToggle?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 bg-brand text-white md:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        {/* Below the dashboard, a back arrow; the brand drops its subtitle on narrow phones to make room. */}
        <div className="flex min-w-0 items-center gap-1 [&_.brand-sub]:hidden min-[400px]:[&_.brand-sub]:block">
          {back && <BackButton tone="dark" />}
          {brand}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {account}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="flex min-h-11 items-center gap-2 rounded-lg border border-[#d9ccea] px-3.5 text-sm font-semibold"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
              {open ? (
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M2 4h14M2 9h14M2 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-menu" className="flex max-h-[calc(100dvh-64px)] flex-col gap-4 overflow-y-auto border-t border-brand-mid px-4 pb-5 pt-3">
          {children}
        </div>
      )}
    </header>
  );
}
