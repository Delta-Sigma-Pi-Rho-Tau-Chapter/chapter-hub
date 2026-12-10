"use client";

import { useState } from "react";

export type PickerMember = { id: string; name: string; detail?: string };

/**
 * A searchable list of names with checkboxes. Ticked names are sent with the form as `name`
 * (one value per brother). Searching only hides names; ticked ones stay ticked.
 */
export function MemberPicker({ members, name, initial = [] }: { members: PickerMember[]; name: string; initial?: string[] }) {
  const [picked, setPicked] = useState(() => new Set(initial));
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // Enter would submit the whole form; here it only searches.
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder="Search names"
          aria-label="Search names"
          className="field min-w-0 flex-[1_1_200px]"
        />
        <span className="text-sm font-semibold text-muted" aria-live="polite">
          {picked.size} picked
        </span>
        {picked.size > 0 && (
          <button type="button" onClick={() => setPicked(new Set())} className="text-sm font-semibold text-navy hover:underline">
            Clear
          </button>
        )}
      </div>
      <ul className="max-h-72 overflow-y-auto rounded-lg border border-line bg-white">
        {members.map((m) => {
          const shown = !q || m.name.toLowerCase().includes(q);
          return (
            <li key={m.id} className={shown ? "border-b border-[#efeaf5] last:border-0" : "hidden"}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-brand-soft">
                <input
                  type="checkbox"
                  name={name}
                  value={m.id}
                  checked={picked.has(m.id)}
                  onChange={() => toggle(m.id)}
                  className="size-[18px] shrink-0 accent-[#330066]"
                />
                <span className="min-w-0 flex-1">{m.name}</span>
                {m.detail && <span className="shrink-0 text-xs text-muted">{m.detail}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
