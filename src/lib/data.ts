import "server-only";
import { db, check } from "./db";
import { njLocalToIso } from "./time";

export type Member = {
  id: string;
  name: string;
  email: string | null;
  position: string | null;
  is_eboard: boolean;
  active: boolean;
};

export type EventKind = "chapter" | "social" | "service" | "professional" | "deadline" | "rush";

export type ChapterEvent = {
  id: string;
  title: string;
  kind: EventKind;
  starts_at: string;
  location: string | null;
  attendance_required: boolean;
};

export type AttendanceStatus = "present" | "excused" | "absent";

export type Charge = { id: string; title: string; amount_cents: number; due_date: string | null };

export type MyCharge = { id: string; paid: boolean; paid_at: string | null; charge: Charge };

const MEMBER_COLS = "id, name, email, position, is_eboard, active";
const EVENT_COLS = "id, title, kind, starts_at, location, attendance_required";

// ---------- Members ----------

export async function getMember(id: string): Promise<Member | null> {
  const r = await db().from("members").select(MEMBER_COLS).eq("id", id).maybeSingle();
  return check(r) as Member | null;
}

export async function listMembers(opts: { includeInactive?: boolean } = {}): Promise<Member[]> {
  let q = db().from("members").select(MEMBER_COLS).order("name");
  if (!opts.includeInactive) q = q.eq("active", true);
  return check(await q) as Member[];
}

// ---------- Events ----------

export async function listEventsBetween(fromIso: string, toIso: string): Promise<ChapterEvent[]> {
  const r = await db()
    .from("events")
    .select(EVENT_COLS)
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .order("starts_at");
  return check(r) as ChapterEvent[];
}

export async function listUpcomingEvents(limit: number): Promise<ChapterEvent[]> {
  const r = await db()
    .from("events")
    .select(EVENT_COLS)
    .gte("starts_at", new Date(Date.now() - 3 * 3_600_000).toISOString())
    .order("starts_at")
    .limit(limit);
  return check(r) as ChapterEvent[];
}

export async function listRecentEvents(limit: number): Promise<ChapterEvent[]> {
  const r = await db()
    .from("events")
    .select(EVENT_COLS)
    .lt("starts_at", new Date(Date.now() + 7 * 86_400_000).toISOString())
    .order("starts_at", { ascending: false })
    .limit(limit);
  return check(r) as ChapterEvent[];
}

export async function getEvent(id: string): Promise<ChapterEvent | null> {
  if (!isUuid(id)) return null;
  const r = await db().from("events").select(EVENT_COLS).eq("id", id).maybeSingle();
  return check(r) as ChapterEvent | null;
}

// ---------- Attendance ----------

export async function attendanceForEvent(eventId: string): Promise<Map<string, AttendanceStatus>> {
  const r = await db().from("attendance").select("member_id, status").eq("event_id", eventId);
  const rows = check(r) as { member_id: string; status: AttendanceStatus }[];
  return new Map(rows.map((x) => [x.member_id, x.status]));
}

export async function attendanceForMember(memberId: string): Promise<Map<string, AttendanceStatus>> {
  const r = await db().from("attendance").select("event_id, status").eq("member_id", memberId);
  const rows = check(r) as { event_id: string; status: AttendanceStatus }[];
  return new Map(rows.map((x) => [x.event_id, x.status]));
}

export type AttendanceStats = { present: number; excused: number; counted: number; rate: number | null };

/** Required events that have already started since `sinceIso` (oldest first). */
export async function requiredEventsSince(sinceIso: string): Promise<string[]> {
  const r = await db()
    .from("events")
    .select("id")
    .eq("attendance_required", true)
    .gte("starts_at", sinceIso)
    .lt("starts_at", new Date().toISOString());
  return (check(r) as { id: string }[]).map((e) => e.id);
}

/** Unrecorded required events count as absent. Excused ones don't count either way. */
export function tallyAttendance(required: string[], mine: Map<string, AttendanceStatus>): AttendanceStats {
  let present = 0;
  let excused = 0;
  for (const id of required) {
    const s = mine.get(id);
    if (s === "present") present++;
    else if (s === "excused") excused++;
  }
  const counted = required.length - excused;
  return { present, excused, counted, rate: counted > 0 ? Math.round((present / counted) * 100) : null };
}

/** One brother's attendance at required events since the semester started. */
export async function attendanceSummary(memberId: string, sinceIso: string): Promise<AttendanceStats> {
  const [required, mine] = await Promise.all([requiredEventsSince(sinceIso), attendanceForMember(memberId)]);
  return tallyAttendance(required, mine);
}

// ---------- Dues ----------

export async function chargesForMember(memberId: string): Promise<MyCharge[]> {
  const r = await db()
    .from("member_charges")
    .select("id, paid, paid_at, charge:charges(id, title, amount_cents, due_date)")
    .eq("member_id", memberId);
  const rows = check(r) as unknown as MyCharge[];
  return rows.sort((a, b) => (a.charge.due_date ?? "9999").localeCompare(b.charge.due_date ?? "9999"));
}

export async function listCharges(limit: number): Promise<Charge[]> {
  const r = await db()
    .from("charges")
    .select("id, title, amount_cents, due_date")
    .order("created_at", { ascending: false })
    .limit(limit);
  return check(r) as Charge[];
}

export async function ledgerRows(chargeIds: string[]) {
  if (chargeIds.length === 0) return [];
  const r = await db().from("member_charges").select("id, charge_id, member_id, paid").in("charge_id", chargeIds);
  return check(r) as { id: string; charge_id: string; member_id: string; paid: boolean }[];
}

/** Every unpaid charge in the chapter, with who owes it. Used for the E-board Standing page. */
export async function allUnpaid(): Promise<{ member_id: string; charge: Charge }[]> {
  const r = await db()
    .from("member_charges")
    .select("member_id, charge:charges(id, title, amount_cents, due_date)")
    .eq("paid", false);
  return check(r) as unknown as { member_id: string; charge: Charge }[];
}

// ---------- Chapter settings ----------

export type Settings = {
  semester_name: string;
  semester_start: string | null; // "2027-01-20"
  semester_end: string | null;
  attendance_min_pct: number;
  service_hours_required: number;
  service_hours_due: string | null;
  hours_need_approval: boolean;
  venmo_handle: string;
};

export const DEFAULT_SETTINGS: Settings = {
  semester_name: "This semester",
  semester_start: null,
  semester_end: null,
  attendance_min_pct: 75,
  service_hours_required: 10,
  service_hours_due: null,
  hours_need_approval: true,
  venmo_handle: "dsprhotau",
};

export async function getSettings(): Promise<Settings> {
  const r = await db()
    .from("chapter_settings")
    .select(
      "semester_name, semester_start, semester_end, attendance_min_pct, service_hours_required, service_hours_due, hours_need_approval, venmo_handle",
    )
    .eq("id", 1)
    .maybeSingle();
  const row = check(r) as Settings | null;
  // numeric columns arrive as strings or numbers depending on the driver
  return row ? { ...row, service_hours_required: Number(row.service_hours_required) } : DEFAULT_SETTINGS;
}

/** When "this semester" started, as an ISO instant: the semester start date, or 6 months ago if none is set. */
export function semesterStartIso(s: Settings): string {
  return s.semester_start
    ? njLocalToIso(`${s.semester_start}T00:00`)
    : new Date(Date.now() - 183 * 86_400_000).toISOString();
}

// ---------- Volunteer hours ----------

export type HoursStatus = "pending" | "approved" | "rejected";

export type HoursEntry = {
  id: string;
  member_id: string;
  served_on: string;
  hours: number;
  organization: string;
  description: string | null;
  status: HoursStatus;
  created_at: string;
};

const HOURS_COLS = "id, member_id, served_on, hours, organization, description, status, created_at";
const toEntry = (e: HoursEntry): HoursEntry => ({ ...e, hours: Number(e.hours) });

export async function hoursForMember(memberId: string): Promise<HoursEntry[]> {
  const r = await db()
    .from("volunteer_hours")
    .select(HOURS_COLS)
    .eq("member_id", memberId)
    .order("served_on", { ascending: false });
  return (check(r) as HoursEntry[]).map(toEntry);
}

export async function listHours(opts: { status?: HoursStatus; since?: string | null; limit?: number } = {}) {
  let q = db().from("volunteer_hours").select(HOURS_COLS).order("served_on", { ascending: false });
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.since) q = q.gte("served_on", opts.since);
  if (opts.limit) q = q.limit(opts.limit);
  return (check(await q) as HoursEntry[]).map(toEntry);
}

/** Sums approved and pending hours, counting only hours served since the semester start (if set). */
export function totalHours(entries: HoursEntry[], since: string | null) {
  let approved = 0;
  let pending = 0;
  for (const e of entries) {
    if (since && e.served_on < since) continue;
    if (e.status === "approved") approved += e.hours;
    else if (e.status === "pending") pending += e.hours;
  }
  return { approved: Math.round(approved * 10) / 10, pending: Math.round(pending * 10) / 10 };
}

// ---------- Announcements ----------

export type AnnouncementKind = "announcement" | "newsletter";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  kind: AnnouncementKind;
  pinned: boolean;
  created_at: string;
  author: { name: string; position: string | null } | null;
};

export async function listAnnouncements(limit: number): Promise<Announcement[]> {
  const r = await db()
    .from("announcements")
    .select("id, title, body, kind, pinned, created_at, author:members(name, position)")
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return check(r) as unknown as Announcement[];
}

export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
