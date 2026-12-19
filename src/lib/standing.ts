import "server-only";
import { payHint } from "./payment";
import {
  allUnpaid,
  attendanceForMember,
  chargesForMember,
  hoursForMember,
  listHours,
  requiredEventsSince,
  semesterStartIso,
  tallyAttendance,
  totalHours,
  type AttendanceStats,
  type AttendanceStatus,
  type Charge,
  type Settings,
} from "./data";
import { db, check } from "./db";
import { dayKey, fmtDueDate, fmtMoney } from "./time";

/**
 * A brother's standing this semester: attendance, volunteer hours and dues, plus the warnings
 * that come from them. The rules for warnings are all in alertsFor() below.
 */
export type Standing = {
  attendance: AttendanceStats;
  hours: { approved: number; pending: number };
  owedCents: number;
  overdue: Charge[];
  dueSoon: Charge[];
  alerts: Alert[];
};

export type Alert = { level: "warning" | "notice"; text: string; href: string };

const DUE_SOON_DAYS = 7;
const HOURS_URGENT_DAYS = 21;
// Attendance warnings wait until at least this many required events have happened,
// so one missed meeting in week one doesn't flag everybody.
const MIN_EVENTS_FOR_ATTENDANCE_ALERT = 2;

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function splitCharges(unpaid: Charge[], today: string) {
  const soon = addDays(today, DUE_SOON_DAYS);
  return {
    owedCents: unpaid.reduce((s, c) => s + c.amount_cents, 0),
    overdue: unpaid.filter((c) => c.due_date !== null && c.due_date < today),
    dueSoon: unpaid.filter((c) => c.due_date !== null && c.due_date >= today && c.due_date <= soon),
  };
}

export function alertsFor(
  s: Omit<Standing, "alerts">,
  settings: Settings,
  today: string,
  who: "you" | "they" = "you",
): Alert[] {
  const alerts: Alert[] = [];
  const you = who === "you";

  if (s.overdue.length > 0) {
    const total = s.overdue.reduce((sum, c) => sum + c.amount_cents, 0);
    alerts.push({
      level: "warning",
      text:
        `${fmtMoney(total)} overdue (${s.overdue.map((c) => c.title).join(", ")}).` +
        (you ? ` ${payHint(settings)}` : ""),
      href: "/dues",
    });
  }
  for (const c of s.dueSoon) {
    alerts.push({ level: "notice", text: `${c.title} (${fmtMoney(c.amount_cents)}) is due ${fmtDueDate(c.due_date)}.`, href: "/dues" });
  }

  const a = s.attendance;
  if (a.rate !== null && a.counted >= MIN_EVENTS_FOR_ATTENDANCE_ALERT && a.rate < settings.attendance_min_pct) {
    alerts.push({
      level: "warning",
      text: `${you ? "Your" : "Their"} attendance is ${a.rate}%, below the ${settings.attendance_min_pct}% requirement.`,
      href: "/attendance",
    });
  }

  const need = settings.service_hours_required;
  const left = Math.round((need - s.hours.approved) * 10) / 10;
  if (need > 0 && left > 0) {
    const due = settings.service_hours_due ?? settings.semester_end;
    const dueText = due ? ` by ${fmtDueDate(due)}` : " this semester";
    const pendingText = s.hours.pending > 0 ? ` (${s.hours.pending} waiting for approval)` : "";
    if (due && due < today) {
      alerts.push({ level: "warning", text: `Missed the volunteer hours deadline: ${s.hours.approved} of ${need} hours${pendingText}.`, href: "/hours" });
    } else if (due && due <= addDays(today, HOURS_URGENT_DAYS)) {
      alerts.push({ level: "warning", text: `${left} more volunteer hours needed${dueText}${pendingText}.`, href: "/hours" });
    } else {
      alerts.push({ level: "notice", text: `${s.hours.approved} of ${need} volunteer hours done; ${left} to go${dueText}${pendingText}.`, href: "/hours" });
    }
  }
  return alerts;
}

/** Standing for one brother (dashboard). */
export async function memberStanding(memberId: string, settings: Settings): Promise<Standing> {
  const today = dayKey(new Date());
  const [required, mine, charges, hours] = await Promise.all([
    requiredEventsSince(semesterStartIso(settings)),
    attendanceForMember(memberId),
    chargesForMember(memberId),
    hoursForMember(memberId),
  ]);
  const base = {
    attendance: tallyAttendance(required, mine),
    hours: totalHours(hours, settings.semester_start),
    ...splitCharges(charges.filter((c) => !c.paid).map((c) => c.charge), today),
  };
  return { ...base, alerts: alertsFor(base, settings, today) };
}

/** Standing for every brother at once (E-board Standing page). Four queries in total. */
export async function chapterStanding(memberIds: string[], settings: Settings): Promise<Map<string, Standing>> {
  const today = dayKey(new Date());
  const required = await requiredEventsSince(semesterStartIso(settings));
  const [attendanceRows, unpaid, hours] = await Promise.all([
    required.length
      ? db().from("attendance").select("member_id, event_id, status").in("event_id", required)
      : Promise.resolve({ data: [], error: null }),
    allUnpaid(),
    listHours({ since: settings.semester_start }),
  ]);
  const byMember = new Map<string, Map<string, AttendanceStatus>>();
  for (const row of check(attendanceRows) as { member_id: string; event_id: string; status: AttendanceStatus }[]) {
    if (!byMember.has(row.member_id)) byMember.set(row.member_id, new Map());
    byMember.get(row.member_id)!.set(row.event_id, row.status);
  }
  const out = new Map<string, Standing>();
  for (const id of memberIds) {
    const base = {
      attendance: tallyAttendance(required, byMember.get(id) ?? new Map()),
      hours: totalHours(hours.filter((h) => h.member_id === id), settings.semester_start),
      ...splitCharges(unpaid.filter((u) => u.member_id === id).map((u) => u.charge), today),
    };
    out.set(id, { ...base, alerts: alertsFor(base, settings, today, "they") });
  }
  return out;
}
