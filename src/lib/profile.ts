/** Shared by the profile form (browser) and the save action (server). */

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "May 2027" from "2027-05-01". */
export function fmtGraduation(d: string | null): string {
  if (!d) return "";
  return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}

/** "March 14" from "2004-03-14" (no year, people don't need to see it). */
export function fmtBirthday(d: string | null): string {
  if (!d) return "";
  return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
}

/** Only follow paths on this site ("/checkin/..."), never "//other-site.com". */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
