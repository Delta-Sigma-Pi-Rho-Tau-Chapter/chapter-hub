/**
 * Which officers can use which E-board tools. Matched against each brother's position on the
 * roster (capital letters and extra spaces don't matter), and they still need the E-board password.
 *
 * To change who has access, edit the lists below. If an officer's title on the roster is spelled
 * differently (say "VP of CS"), either fix the roster or add that spelling here.
 * Tools not listed here (calendar, announcements, polls, settings) are open to all of E-board.
 */
export type Area = "dues" | "hours" | "excuses" | "attendance" | "standing" | "roster";

const LEADERS = ["President", "Senior Vice President"];

export const ACCESS: Record<Area, string[]> = {
  dues: [...LEADERS, "VP of Finance"],
  hours: [...LEADERS, "VP of Community Service"],
  excuses: [...LEADERS, "VP of Chapter Operations"],
  attendance: [...LEADERS, "VP of Chapter Operations"],
  // Standing shows attendance, hours and dues together, so only people with all three see it.
  standing: [...LEADERS],
  // The roster sets positions and who is E-board, which decides everyone else's access, so it stays with the top two.
  roster: [...LEADERS],
};

export const AREA_LABEL: Record<Area, string> = {
  dues: "the dues ledger",
  hours: "volunteer hour approvals",
  excuses: "excuse requests",
  attendance: "attendance",
  standing: "chapter standing",
  roster: "the roster",
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** One position can hold two titles, like "VP of Finance / Fundraising Chair". */
export function accessFor(position: string | null): Record<Area, boolean> {
  const titles = new Set((position ?? "").split(/[,/&;]| and (?=vp|president|senior)/i).map(norm).filter(Boolean));
  const out = {} as Record<Area, boolean>;
  for (const area of Object.keys(ACCESS) as Area[]) out[area] = ACCESS[area].some((t) => titles.has(norm(t)));
  return out;
}
