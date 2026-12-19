import type { Settings } from "./data";

/**
 * How brothers pay the chapter. Zelle (the chapter's bank account) comes first; Venmo is a backup.
 * Either is hidden when its setting is empty.
 */
export type PayWays = {
  zelle: { to: string; name: string } | null;
  venmo: string | null;
};

export function payWays(s: Settings): PayWays {
  return {
    zelle: s.zelle_to ? { to: s.zelle_to, name: s.zelle_name } : null,
    venmo: s.venmo_handle || null,
  };
}

/** One line for reminders and alerts, e.g. "Pay with Zelle to dues@example.com." */
export function payHint(s: Settings): string {
  const w = payWays(s);
  if (w.zelle) return `Pay with Zelle to ${w.zelle.to}${w.venmo ? ` (or Venmo @${w.venmo})` : ""}.`;
  if (w.venmo) return `Pay on Venmo @${w.venmo}.`;
  return "Ask the VP of Finance how to pay.";
}

/** The note a brother should add, so the VP of Finance can match the payment. */
export function payNote(chargeTitle: string, memberName: string): string {
  return `${chargeTitle} - ${memberName}`;
}

/** Opens Venmo (app on phones, website on computers) with the payment filled in. */
export function venmoPayUrl(handle: string, cents: number, note: string): string {
  const q = new URLSearchParams({ txn: "pay", amount: (cents / 100).toFixed(2), note });
  return `https://venmo.com/${encodeURIComponent(handle)}?${q}`;
}

/**
 * Checks what an officer typed as the Zelle email or phone. Returns it tidied up
 * ("(732) 555-0100" for phones), "" for empty, or null if it isn't an email or US phone.
 */
export function cleanZelleTo(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  if (v.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 120 ? v.toLowerCase() : null;
  let d = v.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : null;
}
