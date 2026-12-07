import "server-only";
import { db, check } from "./db";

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

/**
 * Attendance at required events that have already started this semester-ish window
 * (the last 6 months). Unrecorded required events count as absent. Excused ones don't count.
 */
export async function attendanceSummary(memberId: string) {
  const since = new Date(Date.now() - 183 * 86_400_000).toISOString();
  const r = await db()
    .from("events")
    .select("id")
    .eq("attendance_required", true)
    .gte("starts_at", since)
    .lt("starts_at", new Date().toISOString());
  const required = (check(r) as { id: string }[]).map((e) => e.id);
  const mine = await attendanceForMember(memberId);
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

export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
