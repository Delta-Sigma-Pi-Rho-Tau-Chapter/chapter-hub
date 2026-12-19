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
  birthday: string | null; // yyyy-mm-dd
  graduation: string | null; // yyyy-mm-01, the month they expect to graduate
  profile_completed_at: string | null;
  pledge_class: string | null; // e.g. "Alpha Eta", from the chapter website (src/lib/pledgeClasses.ts)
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

export type MyCharge = { id: string; paid: boolean; paid_at: string | null; claimed_at: string | null; charge: Charge };

const MEMBER_COLS = "id, name, email, position, is_eboard, active, birthday, graduation, profile_completed_at, pledge_class";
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
    .select("id, paid, paid_at, claimed_at, charge:charges(id, title, amount_cents, due_date)")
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
  const r = await db().from("member_charges").select("id, charge_id, member_id, paid, claimed_at").in("charge_id", chargeIds);
  return check(r) as { id: string; charge_id: string; member_id: string; paid: boolean; claimed_at: string | null }[];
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
  /** Email or US phone enrolled in Zelle for the chapter bank account. Empty: Zelle is hidden. */
  zelle_to: string;
  /** The name brothers should see in their bank app before sending. */
  zelle_name: string;
  /** Empty: Venmo is hidden. */
  venmo_handle: string;
  google_calendar_url: string | null;
};

export const DEFAULT_SETTINGS: Settings = {
  semester_name: "This semester",
  semester_start: null,
  semester_end: null,
  attendance_min_pct: 75,
  service_hours_required: 10,
  service_hours_due: null,
  hours_need_approval: true,
  zelle_to: "",
  zelle_name: "",
  venmo_handle: "dsprhotau",
  google_calendar_url: null,
};

const SETTINGS_COLS =
  "semester_name, semester_start, semester_end, attendance_min_pct, service_hours_required, service_hours_due, hours_need_approval, venmo_handle, google_calendar_url";

export async function getSettings(): Promise<Settings> {
  const one = (cols: string) => db().from("chapter_settings").select(cols).eq("id", 1).maybeSingle();
  let r = await one(`${SETTINGS_COLS}, zelle_to, zelle_name`);
  // Until the Zelle database update has been run, read the older columns so nothing breaks.
  if (r.error && /zelle/.test(r.error.message)) r = await one(SETTINGS_COLS);
  const row = check(r) as Partial<Settings> | null;
  if (!row) return DEFAULT_SETTINGS;
  // numeric columns arrive as strings or numbers depending on the driver
  return { ...DEFAULT_SETTINGS, ...row, service_hours_required: Number(row.service_hours_required) };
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
  /** Who it was for, e.g. "E-board" or "Class of 2027". Null: the whole chapter. */
  audience_label: string | null;
  author: { name: string; position: string | null } | null;
};

/**
 * Newest posts (pinned first) that this viewer may see: everything for officers; for everyone
 * else, posts for the whole chapter plus posts sent to a group they were in.
 */
export async function listAnnouncements(limit: number, viewer: { memberId: string; officer: boolean }): Promise<Announcement[]> {
  let q = db()
    .from("announcements")
    .select("id, title, body, kind, pinned, created_at, audience_label, author:members!author_id(name, position)")
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (!viewer.officer) {
    const mine = check(
      await db().from("announcement_audience").select("announcement_id").eq("member_id", viewer.memberId),
    ) as { announcement_id: string }[];
    const ids = mine.map((m) => m.announcement_id).filter(isUuid);
    q = q.or(ids.length ? `audience_label.is.null,id.in.(${ids.join(",")})` : "audience_label.is.null");
  }
  return check(await q) as unknown as Announcement[];
}

export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

// ---------- Excuse requests ----------

export type ExcuseStatus = "pending" | "approved" | "denied";

export type Excuse = {
  id: string;
  event_id: string;
  member_id: string;
  reason: string;
  status: ExcuseStatus;
  created_at: string;
  reviewed_at: string | null;
  event: { title: string; starts_at: string } | null;
};

const EXCUSE_COLS = "id, event_id, member_id, reason, status, created_at, reviewed_at, event:events(title, starts_at)";

export async function excusesForMember(memberId: string): Promise<Excuse[]> {
  const r = await db()
    .from("excuse_requests")
    .select(EXCUSE_COLS)
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(20);
  return check(r) as unknown as Excuse[];
}

export async function listExcuses(opts: { status?: ExcuseStatus; limit?: number } = {}): Promise<Excuse[]> {
  let q = db().from("excuse_requests").select(EXCUSE_COLS).order("created_at", { ascending: !!opts.status });
  if (opts.status) q = q.eq("status", opts.status);
  else q = q.neq("status", "pending");
  return check(await q.limit(opts.limit ?? 100)) as unknown as Excuse[];
}

export async function countPending(table: "excuse_requests" | "volunteer_hours"): Promise<number> {
  const r = await db().from(table).select("id", { count: "exact", head: true }).eq("status", "pending");
  if (r.error) return 0;
  return r.count ?? 0;
}

/** Required events a brother can still ask to be excused from: the past week through the next two months. */
export async function excusableEvents(): Promise<ChapterEvent[]> {
  const events = await listEventsBetween(
    new Date(Date.now() - 7 * 86_400_000).toISOString(),
    new Date(Date.now() + 60 * 86_400_000).toISOString(),
  );
  return events.filter((e) => e.attendance_required);
}

// ---------- Polls ----------

export type PollOption = { id: string; label: string; position: number };

export type Poll = {
  id: string;
  question: string;
  details: string | null;
  allow_multiple: boolean;
  closes_at: string | null;
  created_at: string;
  options: PollOption[];
};

export type PollVote = { poll_id: string; option_id: string; member_id: string };

export function isPollOpen(p: Pick<Poll, "closes_at">): boolean {
  return p.closes_at === null || new Date(p.closes_at).getTime() > Date.now();
}

export async function listPolls(limit: number): Promise<Poll[]> {
  const r = await db()
    .from("polls")
    .select("id, question, details, allow_multiple, closes_at, created_at, options:poll_options(id, label, position)")
    .order("created_at", { ascending: false })
    .limit(limit);
  const polls = check(r) as Poll[];
  for (const p of polls) p.options.sort((a, b) => a.position - b.position);
  return polls;
}

export async function votesForPolls(pollIds: string[]): Promise<PollVote[]> {
  if (pollIds.length === 0) return [];
  const r = await db().from("poll_votes").select("poll_id, option_id, member_id").in("poll_id", pollIds);
  return check(r) as PollVote[];
}

/** Open polls this brother hasn't voted in yet. */
export async function unvotedPolls(memberId: string): Promise<Poll[]> {
  const open = (await listPolls(20)).filter(isPollOpen);
  if (open.length === 0) return [];
  const r = await db()
    .from("poll_votes")
    .select("poll_id")
    .eq("member_id", memberId)
    .in("poll_id", open.map((p) => p.id));
  const voted = new Set((check(r) as { poll_id: string }[]).map((v) => v.poll_id));
  return open.filter((p) => !voted.has(p.id));
}

// ---------- Birthdays ----------

/** Active brothers whose birthday falls in the next `days` days (today included), soonest first. */
export async function upcomingBirthdays(today: string, days: number): Promise<{ name: string; birthday: string; inDays: number }[]> {
  const r = await db().from("members").select("name, birthday").eq("active", true).not("birthday", "is", null);
  const rows = check(r) as { name: string; birthday: string }[];
  const base = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const out: { name: string; birthday: string; inDays: number }[] = [];
  for (const m of rows) {
    const mo = +m.birthday.slice(5, 7) - 1;
    const d = +m.birthday.slice(8, 10);
    let next = Date.UTC(+today.slice(0, 4), mo, d);
    if (next < base) next = Date.UTC(+today.slice(0, 4) + 1, mo, d);
    const inDays = Math.round((next - base) / 86_400_000);
    if (inDays < days) out.push({ ...m, inDays });
  }
  return out.sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name));
}

// ---------- Officer PINs ----------
// Kept out of Member on purpose so the scrambled PIN never ends up in a page sent to the browser.

export type PinState = { pin_hash: string | null; pin_failed: number; pin_locked_until: string | null };

export async function getPinState(memberId: string): Promise<PinState> {
  const r = await db().from("members").select("pin_hash, pin_failed, pin_locked_until").eq("id", memberId).maybeSingle();
  return (check(r) as PinState | null) ?? { pin_hash: null, pin_failed: 0, pin_locked_until: null };
}

/** Which brothers have made a PIN (for the roster). */
export async function membersWithPin(): Promise<Set<string>> {
  const r = await db().from("members").select("id").not("pin_hash", "is", null);
  return new Set((check(r) as { id: string }[]).map((m) => m.id));
}

// ---------- Semester snapshots ----------

export type SemesterReport = {
  id: string;
  semester_name: string;
  starts_on: string | null;
  ends_on: string | null;
  standing: unknown;
  created_at: string;
};

export async function listSemesterReports(): Promise<Omit<SemesterReport, "standing">[]> {
  const r = await db().from("semester_reports").select("id, semester_name, starts_on, ends_on, created_at").order("created_at", { ascending: false });
  return check(r) as Omit<SemesterReport, "standing">[];
}

export async function getSemesterReport(id: string): Promise<SemesterReport | null> {
  if (!isUuid(id)) return null;
  const r = await db().from("semester_reports").select("id, semester_name, starts_on, ends_on, standing, created_at").eq("id", id).maybeSingle();
  return check(r) as SemesterReport | null;
}

/** Brothers who tapped "I paid" and are waiting for the VP of Finance to confirm. */
export type PaymentClaim = { id: string; member_id: string; claimed_at: string; charge: Charge };

export async function paymentClaims(): Promise<PaymentClaim[]> {
  const r = await db()
    .from("member_charges")
    .select("id, member_id, claimed_at, charge:charges(id, title, amount_cents, due_date)")
    .eq("paid", false)
    .not("claimed_at", "is", null)
    .order("claimed_at");
  return check(r) as unknown as PaymentClaim[];
}

// ---------- Reimbursements ----------

export type ReimbursementStatus = "pending" | "approved" | "paid" | "denied";

export type Reimbursement = {
  id: string;
  member_id: string;
  amount_cents: number;
  description: string;
  spent_on: string;
  receipt_path: string | null;
  status: ReimbursementStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const REIMB_COLS = "id, member_id, amount_cents, description, spent_on, receipt_path, status, review_note, reviewed_at, created_at";

export async function reimbursementsForMember(memberId: string): Promise<Reimbursement[]> {
  const r = await db().from("reimbursements").select(REIMB_COLS).eq("member_id", memberId).order("created_at", { ascending: false }).limit(30);
  return check(r) as Reimbursement[];
}

/** `open`: waiting for approval or payment. Otherwise the most recent finished ones. */
export async function listReimbursements(open: boolean): Promise<Reimbursement[]> {
  const q = db().from("reimbursements").select(REIMB_COLS);
  const r = open
    ? await q.in("status", ["pending", "approved"]).order("created_at")
    : await q.in("status", ["paid", "denied"]).order("reviewed_at", { ascending: false }).limit(40);
  return check(r) as Reimbursement[];
}

export async function getReimbursement(id: string): Promise<Reimbursement | null> {
  if (!isUuid(id)) return null;
  return check(await db().from("reimbursements").select(REIMB_COLS).eq("id", id).maybeSingle()) as Reimbursement | null;
}

// ---------- Meetings and action items ----------

export type MeetingAudience = "eboard" | "chapter";

export type Meeting = {
  id: string;
  title: string;
  audience: MeetingAudience;
  held_on: string;
  agenda: string | null;
  minutes: string | null;
  author_id: string | null;
  updated_at: string;
};

const MEETING_COLS = "id, title, audience, held_on, agenda, minutes, author_id, updated_at";

/** Chapter meetings for everyone; E-board meetings too when `withEboard`. Newest first. */
export async function listMeetings(withEboard: boolean, limit = 60): Promise<Meeting[]> {
  let q = db().from("meetings").select(MEETING_COLS);
  if (!withEboard) q = q.eq("audience", "chapter");
  return check(await q.order("held_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit)) as Meeting[];
}

export async function getMeeting(id: string): Promise<Meeting | null> {
  if (!isUuid(id)) return null;
  return check(await db().from("meetings").select(MEETING_COLS).eq("id", id).maybeSingle()) as Meeting | null;
}

export type ActionItem = {
  id: string;
  meeting_id: string | null;
  title: string;
  owner_id: string | null;
  due_on: string | null;
  done_at: string | null;
  created_at: string;
  meeting: { title: string; audience: MeetingAudience } | null;
};

const ITEM_COLS = "id, meeting_id, title, owner_id, due_on, done_at, created_at, meeting:meetings (title, audience)";

export async function actionItemsForMeeting(meetingId: string): Promise<ActionItem[]> {
  const r = await db().from("action_items").select(ITEM_COLS).eq("meeting_id", meetingId).order("created_at");
  return check(r) as unknown as ActionItem[];
}

/** A brother's unfinished action items, soonest due first. */
export async function openActionItemsFor(memberId: string): Promise<ActionItem[]> {
  const r = await db()
    .from("action_items")
    .select(ITEM_COLS)
    .eq("owner_id", memberId)
    .is("done_at", null)
    .order("due_on", { ascending: true, nullsFirst: false })
    .limit(30);
  return check(r) as unknown as ActionItem[];
}

/** Open action items for every meeting the viewer can see, for the meetings list. */
export async function openActionCounts(): Promise<Map<string, number>> {
  const r = await db().from("action_items").select("meeting_id").is("done_at", null);
  const out = new Map<string, number>();
  for (const row of check(r) as { meeting_id: string | null }[]) {
    if (row.meeting_id) out.set(row.meeting_id, (out.get(row.meeting_id) ?? 0) + 1);
  }
  return out;
}

export async function getActionItem(id: string): Promise<Pick<ActionItem, "id" | "owner_id" | "meeting_id"> | null> {
  if (!isUuid(id)) return null;
  return check(await db().from("action_items").select("id, owner_id, meeting_id").eq("id", id).maybeSingle());
}

// ---------- Officer objectives ----------

export type ObjectiveStatus = "not_started" | "on_track" | "at_risk" | "done";

export type Objective = {
  id: string;
  owner_id: string;
  semester: string;
  title: string;
  details: string | null;
  status: ObjectiveStatus;
  progress: number;
  update_note: string | null;
  updated_at: string;
};

const OBJ_COLS = "id, owner_id, semester, title, details, status, progress, update_note, updated_at";

export async function listObjectives(semester: string): Promise<Objective[]> {
  const r = await db().from("objectives").select(OBJ_COLS).eq("semester", semester).order("created_at");
  return check(r) as Objective[];
}

/** Every semester that has objectives, newest first. */
export async function objectiveSemesters(): Promise<string[]> {
  const r = await db().from("objectives").select("semester, created_at").order("created_at", { ascending: false }).limit(2000);
  return [...new Set((check(r) as { semester: string }[]).map((x) => x.semester))];
}

export async function getObjective(id: string): Promise<Objective | null> {
  if (!isUuid(id)) return null;
  return check(await db().from("objectives").select(OBJ_COLS).eq("id", id).maybeSingle()) as Objective | null;
}

// ---------- Email settings ----------

export type EmailPrefs = { email_announcements: boolean; email_reminders: boolean; email_decisions: boolean; email_digest: boolean };

export async function getEmailPrefs(memberId: string): Promise<EmailPrefs | null> {
  if (!isUuid(memberId)) return null;
  const r = await db()
    .from("members")
    .select("email_announcements, email_reminders, email_decisions, email_digest")
    .eq("id", memberId)
    .maybeSingle();
  return check(r) as EmailPrefs | null;
}

// ---------- Groups ----------

export type MemberGroup = { id: string; name: string; member_ids: string[] };

export async function listGroups(): Promise<MemberGroup[]> {
  const r = await db().from("member_groups").select("id, name, members:member_group_members(member_id)").order("name");
  return (check(r) as unknown as { id: string; name: string; members: { member_id: string }[] }[]).map((g) => ({
    id: g.id,
    name: g.name,
    member_ids: g.members.map((m) => m.member_id),
  }));
}

/** Graduation years of active brothers, soonest first, for "Class of 2027" choices. */
export function graduationYears(members: Pick<Member, "graduation">[]): number[] {
  return [...new Set(members.map((m) => (m.graduation ? Number(m.graduation.slice(0, 4)) : 0)).filter(Boolean))].sort();
}
