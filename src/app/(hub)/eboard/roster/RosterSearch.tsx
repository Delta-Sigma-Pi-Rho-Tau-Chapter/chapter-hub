"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** A search box that hides roster rows (li[data-name]) that don't match. */
export function RosterSearch({ children }: { children: ReactNode }) {
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    box.current?.querySelectorAll<HTMLElement>("li[data-name]").forEach((li) => {
      const name = li.dataset.name ?? "";
      li.hidden = words.length > 0 && !words.every((w) => name.includes(w));
    });
  }, [q]);
  return (
    <div ref={box} className="flex flex-col gap-2">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Find a brother, position or class"
        aria-label="Find a brother"
        className="field"
      />
      {children}
    </div>
  );
}
