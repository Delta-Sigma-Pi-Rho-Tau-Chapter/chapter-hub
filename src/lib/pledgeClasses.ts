import "server-only";
import { db, check } from "./db";
import { listMembers, type Member } from "./data";

/**
 * Pledge classes come from the Brothers page of the chapter website. Each class there is a
 * heading ("ALPHA ETA CLASS") followed by its brothers' names. The daily job and the "Sync now"
 * button on the roster read it and set members.pledge_class for every name they can match.
 *
 * If the website's layout changes and nothing can be read, nothing is changed and the roster
 * shows what went wrong. Brothers who aren't on the website keep whatever class they had, and
 * officers can set a class by hand on the roster.
 */
export const BROTHERS_PAGE = "https://www.rutgersdsp.org/brothers";

export type SiteBrother = { name: string; pledgeClass: string };

/** What an officer typed ("alpha theta class") → "Alpha Theta". Empty → null. */
export function cleanClassName(input: string): string | null {
  const s = input.replace(/\s+/g, " ").replace(/\s*\bclass$/i, "").trim().slice(0, 40);
  return s ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : null;
}

const decode = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;|&#x27;/g, "'")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "ALPHA ETA" → "Alpha Eta". */
const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Reads classes and names from the Brothers page HTML. */
export function parseBrothersPage(html: string): SiteBrother[] {
  const out: SiteBrother[] = [];
  let current: string | null = null;
  for (const m of html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const text = decode(m[2]);
    if (m[1] !== "3") {
      // A class heading starts a class. Semester headings ("FALL 2024") sit beside classes and
      // change nothing; any other big heading (the memorial, alumni) ends the list.
      if (/\bCLASS$/i.test(text)) current = titleCase(text.replace(/\s*\bCLASS$/i, ""));
      else if (!/^(SPRING|SUMMER|FALL|WINTER)\s+\d{4}$/i.test(text)) current = null;
      continue;
    }
    // Names are short: skip captions or sentences that aren't a name.
    if (current && /^[A-Za-z][A-Za-z.' -]{2,60}$/.test(text) && text.split(" ").length <= 5) {
      out.push({ name: titleCase(text), pledgeClass: current });
    }
  }
  return out;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/**
 * Finds the roster brother for a website name: the same name, or (for small spelling
 * differences like Kazmi / Kasmi) the only brother with the same first name and a last name
 * one letter off.
 */
export function matchMember(siteName: string, members: Pick<Member, "id" | "name">[]): string | null {
  const n = norm(siteName);
  const exact = members.filter((m) => norm(m.name) === n);
  if (exact.length === 1) return exact[0].id;
  if (exact.length > 1) return null;
  const [first, ...rest] = n.split(" ");
  const last = rest.join(" ");
  const close = members.filter((m) => {
    const [f, ...r] = norm(m.name).split(" ");
    return f === first && last.length > 2 && distance(r.join(" "), last) <= 1;
  });
  return close.length === 1 ? close[0].id : null;
}

export type SyncResult = { ok: boolean; note: string; changed: number; unmatched: string[] };

/** Reads the website and saves each matched brother's pledge class. */
export async function syncPledgeClasses(): Promise<SyncResult> {
  let html: string;
  try {
    const res = await fetch(BROTHERS_PAGE, {
      headers: { "User-Agent": "Mozilla/5.0 (Rho Tau Chapter Hub)" },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`the website answered ${res.status}`);
    html = await res.text();
  } catch (e) {
    return save({ ok: false, note: `Couldn't open the Brothers page (${e instanceof Error ? e.message : "no answer"}). Nothing changed.`, changed: 0, unmatched: [] });
  }

  const site = parseBrothersPage(html);
  if (site.length < 5) {
    return save({
      ok: false,
      note: "The Brothers page didn't list classes the way the hub expects (its layout may have changed). Nothing changed; set classes by hand on the roster.",
      changed: 0,
      unmatched: [],
    });
  }

  const members = await listMembers({ includeInactive: true });
  const current = new Map(members.map((m) => [m.id, m.pledge_class]));
  const unmatched: string[] = [];
  const updates = new Map<string, string>();
  for (const b of site) {
    const id = matchMember(b.name, members);
    if (!id) unmatched.push(`${b.name} (${b.pledgeClass})`);
    else if (current.get(id) !== b.pledgeClass) updates.set(id, b.pledgeClass);
  }
  // One save per class, not per brother.
  const byClass = new Map<string, string[]>();
  for (const [id, cls] of updates) byClass.set(cls, [...(byClass.get(cls) ?? []), id]);
  await Promise.all(
    [...byClass].map(async ([pledge_class, ids]) => check(await db().from("members").update({ pledge_class }).in("id", ids))),
  );
  const classes = new Set(site.map((b) => b.pledgeClass)).size;
  const note =
    `Read ${site.length} brothers in ${classes} classes. ` +
    (updates.size ? `Updated ${updates.size}.` : "Everything already matched.") +
    (unmatched.length ? ` Not on the roster: ${unmatched.join(", ")}.` : "");
  return save({ ok: true, note, changed: updates.size, unmatched });
}

async function save(r: SyncResult): Promise<SyncResult> {
  await db().from("chapter_settings").update({ class_synced_at: new Date().toISOString(), class_sync_note: r.note }).eq("id", 1);
  return r;
}

export async function lastClassSync(): Promise<{ at: string | null; note: string | null }> {
  const r = await db().from("chapter_settings").select("class_synced_at, class_sync_note").eq("id", 1).maybeSingle();
  const row = check(r) as { class_synced_at: string | null; class_sync_note: string | null } | null;
  return { at: row?.class_synced_at ?? null, note: row?.class_sync_note ?? null };
}

const GREEK = ["alpha","beta","gamma","delta","epsilon","zeta","eta","theta","iota","kappa","lambda","mu","nu","xi","omicron","pi","rho","sigma","tau","upsilon","phi","chi","psi","omega"];

/** Where a class falls in Greek-letter order (Zeta < Alpha Alpha < Alpha Eta). Unknown names go last. */
function greekRank(name: string): number[] | null {
  const letters = name.toLowerCase().split(" ").map((w) => GREEK.indexOf(w));
  return letters.length && letters.every((i) => i >= 0) ? [letters.length, ...letters] : null;
}

/** Classes in use, newest first (Alpha Eta before Alpha Zeta), then any others (like Transfer). */
export function classNames(members: { pledge_class: string | null }[]): string[] {
  const names = [...new Set(members.map((m) => m.pledge_class).filter(Boolean) as string[])];
  return names.sort((a, b) => {
    const ra = greekRank(a);
    const rb = greekRank(b);
    if (!ra || !rb) return ra ? -1 : rb ? 1 : a.localeCompare(b);
    for (let i = 0; i < Math.max(ra.length, rb.length); i++) {
      if ((ra[i] ?? -1) !== (rb[i] ?? -1)) return (rb[i] ?? -1) - (ra[i] ?? -1);
    }
    return 0;
  });
}
