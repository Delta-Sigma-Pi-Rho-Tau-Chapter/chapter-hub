"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";
import { lockEboard } from "@/app/(hub)/eboard/actions";

type Props = { name: string; position: string | null; officer: boolean; eboard: boolean; tone: "light" | "dark" };

/** The signed-in name in the top-right corner. Tap it for profile, switch user, lock E-board and sign out. */
export function AccountMenu({ name, position, officer, eboard, tone }: Props) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const item = "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-semibold text-ink hover:bg-brand-soft";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${name}`}
        className={`flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-1 sm:pr-3 ${
          tone === "dark" ? "text-white hover:bg-brand-mid" : "border border-line bg-white text-brand hover:border-brand"
        }`}
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-gold text-sm font-extrabold text-brand">
          {initials}
        </span>
        <span className="hidden text-sm font-semibold sm:inline">{name.split(" ")[0]}</span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="hidden sm:block">
          <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-line bg-white p-2 text-ink shadow-lg"
        >
          <div className="px-3 pb-2 pt-1.5">
            <p className="text-sm font-bold text-brand">{name}</p>
            <p className="text-xs text-muted">
              {position ?? "Brother"}
              {officer && (eboard ? " · E-board unlocked" : " · E-board locked")}
            </p>
          </div>
          <div className="border-t border-[#efeaf5] pt-1.5">
            <Link href="/profile" role="menuitem" className={item}>
              My profile
            </Link>
            <Link href="/login/who" role="menuitem" className={item}>
              Not you? Switch name
            </Link>
            {eboard && (
              <form action={lockEboard}>
                <button role="menuitem" className={item}>
                  Lock E-board on this device
                </button>
              </form>
            )}
            <form action={signOut}>
              <button role="menuitem" className={`${item} text-rose-ink hover:bg-rose-soft`}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
