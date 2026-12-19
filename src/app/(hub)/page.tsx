import { Suspense } from "react";
import Link from "next/link";
import { ActionItemRow } from "@/components/ActionItemRow";
import { EventButton } from "@/components/EventDetails";
import { Gallery } from "@/components/Gallery";
import { PostBody } from "@/components/PostBody";
import { KindTag, Loading, PageHeader, Tag } from "@/components/ui";
import { galleryPhotos } from "@/config/gallery";
import { requireViewer } from "@/lib/session";
import { attendanceForMember, countPending, listReimbursements, openActionItemsFor, paymentClaims, getSettings, listAnnouncements, unvotedPolls, upcomingBirthdays } from "@/lib/data";
import type { CalendarItem } from "@/lib/calendar";
import { fmtBirthday } from "@/lib/profile";
import { upcomingItems } from "@/lib/calendar";
import { editEventHref, eventInfo } from "@/lib/eventInfo";
import { memberStanding, type Alert } from "@/lib/standing";
import { dayKey, fmtDate, fmtDueDate, fmtMoney, fmtWhen, isAttendanceLive, isWithinDays } from "@/lib/time";

export default function DashboardPage() {
  return (
    <>
      <Gallery photos={galleryPhotos} />
      <Suspense fallback={<Loading label="Loading your dashboard…" />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const { member, can, eboard, officer } = await requireViewer();
  const settings = await getSettings();
  const [standing, upcoming, posts, polls, birthdays, excusesWaiting, hoursWaiting, mine, claims, reimb, todos] = await Promise.all([
    memberStanding(member.id, settings),
    upcomingItems(6, settings),
    listAnnouncements(3, { memberId: member.id, officer: officer || eboard }),
    unvotedPolls(member.id),
    upcomingBirthdays(dayKey(new Date()), 7),
    can.excuses ? countPending("excuse_requests") : 0,
    can.hours && settings.hours_need_approval ? countPending("volunteer_hours") : 0,
    attendanceForMember(member.id),
    can.dues ? paymentClaims() : [],
    can.dues ? listReimbursements(true) : [],
    openActionItemsFor(member.id),
  ]);
  // Required hub events happening right now (Google Calendar events have no check-in).
  const live = upcoming.filter((e) => e.source === "hub" && e.attendance_required && isAttendanceLive(e.starts_at));
  const alerts: Alert[] = [...standing.alerts];
  if (!member.profile_completed_at) {
    alerts.push({ level: "notice", text: "Add your email, birthday and graduation date to your profile.", href: "/profile" });
  }
  for (const p of polls) alerts.push({ level: "notice", text: `New poll: ${p.question} Vote now.`, href: "/polls" });
  if (excusesWaiting) {
    alerts.push({
      level: "notice",
      text: `E-board: ${excusesWaiting} excuse ${excusesWaiting === 1 ? "request is" : "requests are"} waiting for a decision.`,
      href: "/eboard/excuses",
    });
  }
  if (claims.length) {
    alerts.push({
      level: "notice",
      text: `E-board: ${claims.length} ${claims.length === 1 ? "brother says they" : "brothers say they"} paid. Check the bank account or Venmo, then confirm on the ledger.`,
      href: "/eboard/dues",
    });
  }
  const reimbToReview = reimb.filter((r) => r.status === "pending").length;
  if (reimbToReview) {
    alerts.push({
      level: "notice",
      text: `E-board: ${reimbToReview} reimbursement ${reimbToReview === 1 ? "request" : "requests"} to review.`,
      href: "/eboard/reimbursements",
    });
  }
  if (hoursWaiting) {
    alerts.push({
      level: "notice",
      text: `E-board: ${hoursWaiting} volunteer hour ${hoursWaiting === 1 ? "entry is" : "entries are"} waiting for approval.`,
      href: "/eboard/hours",
    });
  }
  const { attendance, hours } = standing;
  const owed = standing.owedCents;
  const next = upcoming[0];
  // Pinned posts, or else anything from the last two weeks
  const fresh = posts.filter((p) => p.pinned || isWithinDays(p.created_at, 14));
  const needHours = settings.service_hours_required;

  return (
    <>
      <PageHeader eyebrow="Rho Tau" title={`Welcome back, ${member.name.split(" ")[0]}`} />

      {live.map((e) => (
        <LiveAttendance key={e.id} event={e} checkedIn={mine.get(e.id) === "present"} canRun={can.attendance} />
      ))}

      {alerts.length > 0 && <Alerts alerts={alerts} />}

      {/* Phones: a row of cards you swipe sideways (the next one peeks in). Computers: a grid. */}
      <div
        aria-label="Your numbers"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] md:gap-4 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        <Link href="/dues" className="card w-[78%] max-w-72 shrink-0 snap-start hover:border-brand md:w-auto md:max-w-none">
          <p className="text-sm font-semibold text-muted">Your balance</p>
          <p className={`mt-1.5 text-3xl font-extrabold ${owed > 0 ? "text-rose" : "text-navy"}`}>{fmtMoney(owed)}</p>
          <p className="mt-1 text-sm text-muted">
            {owed === 0 ? "You're all paid up" : standing.overdue.length ? `${standing.overdue.length} overdue` : "Nothing overdue"}
          </p>
        </Link>
        <Link href="/attendance" className="card w-[78%] max-w-72 shrink-0 snap-start hover:border-brand md:w-auto md:max-w-none">
          <p className="text-sm font-semibold text-muted">Chapter attendance</p>
          <p
            className={`mt-1.5 text-3xl font-extrabold ${
              attendance.rate !== null && attendance.rate < settings.attendance_min_pct ? "text-rose" : "text-brand"
            }`}
          >
            {attendance.rate === null ? "—" : `${attendance.rate}%`}
          </p>
          <p className="mt-1 text-sm text-muted">
            {attendance.counted === 0
              ? "No required events yet"
              : `${attendance.present} of ${attendance.counted} required · need ${settings.attendance_min_pct}%`}
          </p>
        </Link>
        {needHours > 0 && (
          <Link href="/hours" className="card w-[78%] max-w-72 shrink-0 snap-start hover:border-brand md:w-auto md:max-w-none">
            <p className="text-sm font-semibold text-muted">Volunteer hours</p>
            <p className="mt-1.5 text-3xl font-extrabold text-navy">
              {hours.approved} <span className="text-base font-semibold text-muted">/ {needHours}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              {hours.approved >= needHours ? "Requirement met" : `${hours.pending > 0 ? `${hours.pending} pending · ` : ""}Log hours`}
            </p>
          </Link>
        )}
        <div className="w-[78%] max-w-72 shrink-0 snap-start rounded-xl bg-brand p-5 text-white md:w-auto md:max-w-none">
          <p className="text-sm font-semibold text-[#d9ccea]">Next up</p>
          {next ? (
            <>
              <p className="mt-1.5 text-xl font-bold">{next.title}</p>
              <p className="mt-1 text-sm text-[#d9ccea]">{next.all_day ? fmtDate(next.starts_at, { weekday: "short", month: "short", day: "numeric" }) : fmtWhen(next.starts_at)}</p>
            </>
          ) : (
            <p className="mt-1.5 text-lg font-bold">Nothing scheduled</p>
          )}
        </div>
      </div>

      {todos.length > 0 && (
        <section className="card">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="section-title">Your action items</h2>
            <Link href="/meetings" className="text-sm font-semibold text-navy">
              Meetings
            </Link>
          </div>
          <ul>
            {todos.slice(0, 5).map((i) => (
              <ActionItemRow key={i.id} item={i} canToggle showMeeting={eboard || i.meeting?.audience === "chapter"} />
            ))}
          </ul>
        </section>
      )}

      {birthdays.length > 0 && (
        <section className="card flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="section-title">🎂 Birthdays this week</h2>
          <ul className="flex flex-wrap gap-2">
            {birthdays.map((b) => (
              <li key={b.name}>
                <Tag tone={b.inDays === 0 ? "gold" : "purple"}>
                  {b.name} · {b.inDays === 0 ? "today!" : b.inDays === 1 ? "tomorrow" : fmtBirthday(b.birthday)}
                </Tag>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fresh.length > 0 && (
        <section className="card">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="section-title">Announcements</h2>
            <Link href="/announcements" className="text-sm font-semibold text-navy">
              See all
            </Link>
          </div>
          <ul>
            {fresh.map((p) => (
              <li key={p.id} className="flex flex-col gap-1.5 border-t border-[#efeaf5] py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/announcements" className="font-semibold text-brand hover:underline">
                    {p.title}
                  </Link>
                  {p.kind === "newsletter" && <Tag tone="gold">Newsletter</Tag>}
                  <span className="text-xs text-muted">{fmtDate(p.created_at, { month: "short", day: "numeric" })}</span>
                </div>
                <PostBody text={p.body} clamp />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="section-title">Upcoming events</h2>
          <Link href="/calendar" className="text-sm font-semibold text-navy">
            Full calendar
          </Link>
        </div>
        {upcoming.length === 0 && <p className="py-3 text-sm text-muted">No upcoming events.</p>}
        <ul>
          {upcoming.map((e) => (
            <li key={e.id} className="border-t border-[#efeaf5]">
              <EventButton
                info={eventInfo(e, { editHref: eboard ? editEventHref(e) : null, canRunAttendance: can.attendance })}
                className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-3 hover:bg-brand-soft"
              >
                <span className="w-11 shrink-0 text-center">
                  <span className="block text-[11px] font-bold uppercase text-muted">{fmtDate(e.starts_at, { month: "short" })}</span>
                  <span className="block text-xl font-extrabold leading-tight text-brand">{fmtDate(e.starts_at, { day: "numeric" })}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span>
                    <span className="block text-sm font-semibold">{e.title}</span>
                    <span className="block text-sm text-muted">
                      {e.all_day ? "All day" : fmtWhen(e.starts_at)}
                      {e.location && ` · ${e.location}`}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <KindTag kind={e.kind} />
                    {e.source === "hub" && e.attendance_required && isAttendanceLive(e.starts_at) ? (
                      <Tag tone="gold">Attendance live</Tag>
                    ) : (
                      e.attendance_required && <Tag tone="purple">Attendance required</Tag>
                    )}
                  </span>
                </span>
                <span aria-hidden="true" className="self-center text-lg text-muted">
                  ›
                </span>
              </EventButton>
            </li>
          ))}
        </ul>
      </section>
      {settings.semester_end && (
        <p className="text-xs text-muted">
          {settings.semester_name} ends {fmtDueDate(settings.semester_end)}.
        </p>
      )}
    </>
  );
}

/** The big "Attendance live" card while a required event is happening. */
function LiveAttendance({ event: e, checkedIn, canRun }: { event: CalendarItem; checkedIn: boolean; canRun: boolean }) {
  return (
    <section
      aria-label="Attendance live"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border-2 border-gold bg-brand px-5 py-4 text-white"
    >
      <div className="min-w-0 flex-[1_1_260px]">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-gold">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-gold" />
          </span>
          Attendance live
        </p>
        <p className="mt-1 text-lg font-bold">{e.title}</p>
        <p className="text-sm text-[#d9ccea]">
          {fmtWhen(e.starts_at)}
          {e.location && ` · ${e.location}`}
        </p>
      </div>
      <div className="flex flex-[1_1_220px] flex-col gap-2">
        {checkedIn ? (
          <p className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">✓ You&apos;re checked in.</p>
        ) : (
          <p className="text-sm">
            <span className="font-semibold">To check in:</span> point your phone camera at the QR code on the screen at the event and
            tap the link.
          </p>
        )}
        {canRun && (
          <Link href={`/eboard/attendance/${e.id}`} className="btn-primary self-start bg-gold text-brand hover:bg-gold">
            Show the QR code
          </Link>
        )}
      </div>
    </section>
  );
}

function Alerts({ alerts }: { alerts: Alert[] }) {
  const warnings = alerts.filter((a) => a.level === "warning");
  const notices = alerts.filter((a) => a.level === "notice");
  return (
    <section aria-label="Things that need your attention" className="flex flex-col gap-2">
      {[...warnings, ...notices].map((a, i) => (
        <Link
          key={i}
          href={a.href}
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            a.level === "warning" ? "border-rose/30 bg-rose-soft text-rose-ink" : "border-gold/40 bg-gold-soft text-gold-ink"
          }`}
        >
          <span aria-hidden="true" className="mt-px font-extrabold">
            {a.level === "warning" ? "!" : "i"}
          </span>
          <span className="flex-1 font-semibold">{a.text}</span>
          <span aria-hidden="true">›</span>
        </Link>
      ))}
    </section>
  );
}
