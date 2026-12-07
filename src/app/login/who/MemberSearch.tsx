"use client";

import { useState } from "react";
import { chooseMember } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";

/**
 * Type a few letters of your name, then tap it. Matches first or last name.
 * The list scrolls with the page (no inner scroll box): nested scrolling broke on some phones.
 */
export function MemberSearch({ members }: { members: { id: string; name: string }[] }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? members.filter((m) => {
        const name = m.name.toLowerCase();
        return words.every((w) => name.split(/\s+/).some((part) => part.startsWith(w)) || name.includes(w));
      })
    : members;

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Find your name
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Start typing your first or last name"
          autoComplete="off"
          className="field"
        />
      </label>
      <form action={chooseMember} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {shown.map((m) => (
          <SubmitButton
            key={m.id}
            name="memberId"
            value={m.id}
            variant="none"
            pendingLabel="Signing in…"
            className="min-h-12 rounded-lg border border-line bg-white px-3 text-left text-sm font-semibold hover:border-brand hover:bg-brand-soft"
          >
            {m.name}
          </SubmitButton>
        ))}
        {shown.length === 0 && <p className="text-sm text-muted">No one by that name. Check the spelling, or ask the E-board to add you.</p>}
      </form>
    </div>
  );
}
