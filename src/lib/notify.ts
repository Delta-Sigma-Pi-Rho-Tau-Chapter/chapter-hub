import "server-only";
import { db, check } from "./db";
import { getMember, getSettings, listMembers, type Member } from "./data";
import { payWays } from "./payment";
import { calendarItemsBetween } from "./calendar";
import { queueEmails, sendQueuedEmails, sendSoon, type Recipient } from "./email";
import { dayKey, fmtDate, fmtDueDate, fmtMoney, fmtWhen, njLocalToIso } from "./time";

/** What every email the hub sends says. Wording follows the hub's voice: short, the next step, who handles it. */

const first = (name: string) => name.split(" ")[0];
const asRecipient = (m: Pick<Member, "id" | "name" | "email">): Recipient => ({ id: m.id, name: m.name, email: m.email });

/** "2026-12-08" plus n days. */
function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// ---------- Announcements ----------

/** Emails a new post to the brothers it's for (everyone, or the group it was posted to). */
export async function emailAnnouncement(
  post: { id: string; title: string; body: string; kind: string; audience: string | null },
  members: Member[],
): Promise<number> {
  const n = await queueEmails(
    "announcements",
    members.map(asRecipient),
    () => ({
      subject: post.kind === "newsletter" ? `Rho Tau newsletter: ${post.title}` : `Rho Tau: ${post.title}`,
      heading: post.title,
      paragraphs: [
        ...(post.audience ? [`Sent to: ${post.audience}`] : []),
        ...post.body.split(/\n\s*\n/).slice(0, 40),
      ],
      button: { label: "Open the hub", path: "/announcements" },
    }),
    (r) => `announcement:${post.id}:${r.id}`,
  );
  sendSoon();
  return n;
}

// ---------- New charges ----------

/** Emails each brother who was just charged: what it is, how much, when, and how to pay. */
export async function emailNewCharge(
  charge: { id: string; title: string; amount_cents: number; due_date: string | null },
  memberIds: string[],
): Promise<number> {
  const ids = new Set(memberIds);
  const [members, settings] = await Promise.all([listMembers(), getSettings()]);
  const pay = payWays(settings);
  const money = fmtMoney(charge.amount_cents);
  const due = charge.due_date ? `due ${fmtDueDate(charge.due_date)}` : "";
  const howToPay = pay.zelle
    ? `Pay with Zelle to ${pay.zelle.to}${pay.zelle.name ? ` (it should show ${pay.zelle.name})` : ""}. The Dues page has the amount and note to copy${pay.venmo ? ", plus a Venmo option" : ""}.`
    : pay.venmo
      ? "Pay on Venmo from the Dues page: the amount and note fill in for you."
      : "Ask the VP of Finance how to pay.";
  const n = await queueEmails(
    "reminders",
    members.filter((m) => ids.has(m.id)).map(asRecipient),
    (r) => ({
      subject: `New charge: ${charge.title}, ${money}${due ? ` ${due}` : ""}`,
      heading: `${money} for ${charge.title}`,
      paragraphs: [
        `Hey ${first(r.name)}, you've been charged ${money} for ${charge.title}${due ? `, ${due}` : ""}.`,
        `${howToPay} Then tap "I paid" so the VP of Finance knows to check.`,
      ],
      button: { label: "Pay now", path: "/dues" },
    }),
    (r) => `charge:${charge.id}:${r.id}`,
  );
  sendSoon();
  return n;
}

// ---------- Decisions ----------

/** One email to one brother about a decision on something they asked for. */
export async function emailDecision(
  memberId: string,
  key: string,
  content: { subject: string; heading: string; paragraphs: string[]; path: string; label: string },
): Promise<void> {
  const m = await getMember(memberId);
  if (!m || !m.active) return;
  await queueEmails(
    "decisions",
    [asRecipient(m)],
    () => ({ subject: content.subject, heading: content.heading, paragraphs: content.paragraphs, button: { label: content.label, path: content.path } }),
    () => key,
  );
  sendSoon();
}

// ---------- Daily reminders and the Monday summary ----------

/**
 * Run once a day by Vercel Cron (see vercel.json and src/app/api/cron/daily/route.ts).
 * - Dues due in 3 days that a brother hasn't paid or said he paid
 * - Required events tomorrow
 * - Action items due tomorrow
 * - Mondays: a weekly summary for everyone
 * Then sends everything waiting in the queue.
 */
export async function runDailyEmails(now = new Date()): Promise<Record<string, number>> {
  const today = dayKey(now);
  const tomorrow = addDays(today, 1);
  const members = await listMembers();
  const byId = new Map(members.map((m) => [m.id, m]));
  const out: Record<string, number> = {};

  // Dues due in 3 days
  const pay = payWays(await getSettings());
  const howToPay = pay.zelle
    ? `Pay with Zelle to ${pay.zelle.to} (the Dues page has the amount and note to copy)`
    : pay.venmo
      ? "Pay on Venmo from the Dues page (the amount and note fill in for you)"
      : "Pay the VP of Finance";
  const dueDay = addDays(today, 3);
  const dues = check(
    await db()
      .from("member_charges")
      .select("id, member_id, charge:charges!inner(title, amount_cents, due_date)")
      .eq("paid", false)
      .is("claimed_at", null)
      .eq("charge.due_date", dueDay),
  ) as unknown as { id: string; member_id: string; charge: { title: string; amount_cents: number; due_date: string } }[];
  out.dues = 0;
  for (const d of dues) {
    const m = byId.get(d.member_id);
    if (!m) continue;
    out.dues += await queueEmails(
      "reminders",
      [asRecipient(m)],
      () => ({
        subject: `${d.charge.title}: ${fmtMoney(d.charge.amount_cents)} due ${fmtDueDate(d.charge.due_date)}`,
        heading: `${fmtMoney(d.charge.amount_cents)} for ${d.charge.title} is due ${fmtDueDate(d.charge.due_date)}`,
        paragraphs: [
          `Hey ${first(m.name)}, quick heads-up. ${howToPay}, then tap "I paid" so the VP of Finance knows to check.`,
        ],
        button: { label: "Pay now", path: "/dues" },
      }),
      () => `dues:${d.id}:3d`,
    );
  }

  // Required events tomorrow
  const events = (
    await db()
      .from("events")
      .select("id, title, starts_at, location")
      .eq("attendance_required", true)
      .gte("starts_at", njLocalToIso(`${tomorrow}T00:00`))
      .lt("starts_at", njLocalToIso(`${addDays(tomorrow, 1)}T00:00`))
  ).data as { id: string; title: string; starts_at: string; location: string | null }[] | null;
  out.events = 0;
  for (const e of events ?? []) {
    const excused = new Set(
      (check(await db().from("excuse_requests").select("member_id").eq("event_id", e.id).eq("status", "approved")) as { member_id: string }[]).map(
        (x) => x.member_id,
      ),
    );
    out.events += await queueEmails(
      "reminders",
      members.filter((m) => !excused.has(m.id)).map(asRecipient),
      (r) => ({
        subject: `Tomorrow: ${e.title} (attendance required)`,
        heading: `${e.title} is tomorrow`,
        paragraphs: [
          `${fmtWhen(e.starts_at)}${e.location ? ` at ${e.location}` : ""}. Attendance counts, so scan the QR code at the door when you get there.`,
          `Can't make it, ${first(r.name)}? Ask to be excused on the Attendance page before it starts.`,
        ],
        button: { label: "See the event", path: "/calendar" },
      }),
      (r) => `event:${e.id}:${r.id}:1d`,
    );
  }

  // Action items due tomorrow
  const items = check(
    await db()
      .from("action_items")
      .select("id, title, owner_id, due_on")
      .is("done_at", null)
      .eq("due_on", tomorrow),
  ) as { id: string; title: string; owner_id: string | null; due_on: string }[];
  out.actionItems = 0;
  for (const i of items) {
    const m = i.owner_id ? byId.get(i.owner_id) : undefined;
    if (!m) continue;
    out.actionItems += await queueEmails(
      "reminders",
      [asRecipient(m)],
      () => ({
        subject: `Due tomorrow: ${i.title}`,
        heading: `"${i.title}" is due tomorrow`,
        paragraphs: [`Mark it done on the hub once it's taken care of, so the E-board can see it's handled.`],
        button: { label: "Open my action items", path: "/meetings" },
      }),
      () => `action:${i.id}:1d`,
    );
  }

  // Monday summary
  if (fmtDate(now.toISOString(), { weekday: "short" }) === "Mon") {
    out.digest = await queueWeeklyDigest(today, members);
  }

  const sent = await sendQueuedEmails(300);
  return { ...out, sent: sent.sent, failed: sent.failed };
}

async function queueWeeklyDigest(today: string, members: Member[]): Promise<number> {
  const settings = await getSettings();
  const weekEnd = addDays(today, 7);
  const [events, unpaid, items] = await Promise.all([
    calendarItemsBetween(njLocalToIso(`${today}T00:00`), njLocalToIso(`${weekEnd}T00:00`), settings),
    db().from("member_charges").select("member_id, charge:charges(title, amount_cents, due_date)").eq("paid", false),
    db().from("action_items").select("title, owner_id, due_on").is("done_at", null),
  ]);
  const owes = new Map<string, { title: string; amount_cents: number; due_date: string | null }[]>();
  for (const u of check(unpaid) as unknown as { member_id: string; charge: { title: string; amount_cents: number; due_date: string | null } }[]) {
    owes.set(u.member_id, [...(owes.get(u.member_id) ?? []), u.charge]);
  }
  const todo = new Map<string, { title: string; due_on: string | null }[]>();
  for (const i of check(items) as { title: string; owner_id: string | null; due_on: string | null }[]) {
    if (i.owner_id) todo.set(i.owner_id, [...(todo.get(i.owner_id) ?? []), i]);
  }
  const eventLines = events.slice(0, 12).map((e) => ({
    title: e.title,
    detail: `${e.all_day ? fmtDate(e.starts_at, { weekday: "short", month: "short", day: "numeric" }) : fmtWhen(e.starts_at)}${e.location ? ` · ${e.location}` : ""}${
      e.attendance_required ? " · attendance required" : ""
    }`,
  }));

  return queueEmails(
    "digest",
    members.map(asRecipient),
    (r) => {
      const mine = owes.get(r.id) ?? [];
      const total = mine.reduce((s, c) => s + c.amount_cents, 0);
      const myItems = todo.get(r.id) ?? [];
      const paragraphs = [
        eventLines.length ? `Here's the week, ${first(r.name)}.` : `Nothing on the calendar this week, ${first(r.name)}.`,
      ];
      const lines: { title: string; detail?: string }[] = [...eventLines];
      if (total > 0) {
        lines.push({ title: `You owe ${fmtMoney(total)}`, detail: mine.map((c) => `${c.title}${c.due_date ? ` (due ${fmtDueDate(c.due_date)})` : ""}`).join(", ") });
      }
      for (const i of myItems.slice(0, 5)) lines.push({ title: `To do: ${i.title}`, detail: i.due_on ? `due ${fmtDueDate(i.due_on)}` : undefined });
      if (total === 0) paragraphs.push("You're paid up.");
      return {
        subject: `Rho Tau this week${eventLines.length ? `: ${eventLines.length} ${eventLines.length === 1 ? "event" : "events"}` : ""}`,
        heading: "This week at Rho Tau",
        paragraphs,
        items: lines,
        button: { label: "Open the hub", path: "/" },
      };
    },
    (r) => `digest:${today}:${r.id}`,
  );
}

/** A test email to one officer, from Chapter settings. */
export async function emailTest(memberId: string): Promise<{ ok: boolean; message: string }> {
  const m = await getMember(memberId);
  if (!m?.email) return { ok: false, message: "Add your email on your profile first." };
  const n = await queueEmails(
    "test",
    [asRecipient(m)],
    () => ({
      subject: "Test email from the Rho Tau hub",
      heading: "Email is working",
      paragraphs: [`If you're reading this, ${first(m.name)}, the hub can send email.`],
      button: { label: "Open the hub", path: "/" },
    }),
    () => `test:${m.id}:${Date.now()}`,
  );
  if (!n) return { ok: false, message: "Email isn't set up yet (see the steps below)." };
  const r = await sendQueuedEmails(20);
  return r.failed && !r.sent
    ? { ok: false, message: "Gmail didn't accept it. Check the Gmail address and app password in Vercel." }
    : { ok: true, message: `Sent to ${m.email}. Check your inbox (and spam).` };
}
