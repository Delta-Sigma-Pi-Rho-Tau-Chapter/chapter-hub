"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * A form's submit button that greys out and shows `pendingLabel` while saving, so nobody
 * taps twice. With `confirm`, it asks "Are you sure?" first (use it for anything that deletes).
 */
export function SubmitButton({
  children,
  pendingLabel = "Working…",
  confirm,
  className = "",
  variant = "plain",
  name,
  value,
  ariaLabel,
}: {
  children: ReactNode;
  pendingLabel?: string;
  confirm?: string;
  className?: string;
  /** "none" uses only `className` (for buttons with their own look, like ledger cells). */
  variant?: "plain" | "danger" | "primary" | "none";
  name?: string;
  value?: string;
  ariaLabel?: string;
}) {
  const { pending, data } = useFormStatus();
  // When several buttons share one form (Present / Excused / Absent), only the clicked one says "…"
  const mine = pending && (!name || data?.get(name) === value);
  const look = {
    plain: "min-h-9 rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft",
    danger: "min-h-9 rounded-lg border border-line px-3 text-sm font-semibold text-rose-ink hover:bg-rose-soft",
    primary: "min-h-9 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-mid",
    none: "",
  }[variant];
  return (
    <button
      name={name}
      value={value}
      aria-label={ariaLabel}
      disabled={pending}
      aria-busy={mine}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={`disabled:cursor-wait disabled:opacity-60 ${look} ${className}`}
    >
      {mine ? pendingLabel : children}
    </button>
  );
}
