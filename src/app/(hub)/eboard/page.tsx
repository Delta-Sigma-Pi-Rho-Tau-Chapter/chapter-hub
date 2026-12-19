import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer, SESSION_DAYS } from "@/lib/session";
import { ACCESS, AREA_LABEL, type Area } from "@/config/access";
import { PinForm } from "@/components/PinForm";
import { getPinState } from "@/lib/data";

export const metadata: Metadata = { title: "E-board" };

type Props = { searchParams: Promise<{ denied?: string }> };

export default function EboardPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Eboard searchParams={searchParams} />
    </Suspense>
  );
}

/** `area`: only officers with that position see the tool (src/config/access.ts). No area: all of E-board. */
const TOOLS: { href: string; title: string; body: string; area?: Area }[] = [
  { href: "/eboard/standing", title: "Standing", body: "Who's behind on attendance, volunteer hours or dues this semester.", area: "standing" },
  { href: "/eboard/excuses", title: "Excuse requests", body: "Approve or deny brothers who asked to miss a required event.", area: "excuses" },
  { href: "/eboard/hours", title: "Volunteer hours", body: "Approve hours brothers logged, or log hours for a group event.", area: "hours" },
  { href: "/meetings", title: "Meetings", body: "Write agendas and minutes, and give brothers action items to follow up on." },
  { href: "/eboard/objectives", title: "Semester objectives", body: "Each officer’s goals for the semester and how they’re going." },
  { href: "/polls", title: "Polls", body: "Ask the chapter: date-night spots, mixer dates, anything with options." },
  { href: "/announcements", title: "Announcements", body: "Post announcements and newsletters to everyone or one group. Pin the important ones." },
  { href: "/eboard/groups", title: "Groups", body: "Save groups like a committee or pledge class to send announcements to." },
  { href: "/eboard/dues", title: "Dues ledger", body: "Create charges for the chapter and mark who has paid.", area: "dues" },
  { href: "/eboard/reimbursements", title: "Reimbursements", body: "Approve receipts brothers sent in and track who still needs paying back.", area: "dues" },
  { href: "/attendance", title: "Take attendance", body: "Open an event's QR check-in and mark excused absences.", area: "attendance" },
  { href: "/calendar", title: "Calendar", body: "Add, edit and remove chapter events." },
  { href: "/eboard/roster", title: "Roster", body: "Add new brothers, set positions, choose who is E-board, and deactivate people who graduated.", area: "roster" },
  { href: "/eboard/semester", title: "Semesters", body: "Start a new semester and look back at saved standing from past ones.", area: "standing" },
  { href: "/eboard/settings", title: "Chapter settings", body: "Semester dates, attendance and volunteer hour requirements, Zelle and Venmo." },
];

async function Eboard({ searchParams }: Props) {
  const { officer, eboard, can, member } = await requireViewer();
  const { denied } = await searchParams;
  const deniedArea = denied && denied in ACCESS ? (denied as Area) : null;

  if (!officer) {
    return (
      <section className="card mx-auto mt-6 flex w-full max-w-md flex-col gap-3">
        <h1 className="text-xl font-extrabold text-brand">For E-board members</h1>
        <p className="text-sm leading-relaxed">
          This section is for officers. If you&apos;re on the E-board and seeing this, ask the President or VP of Chapter
          Operations to mark you as E-board on the roster.
        </p>
      </section>
    );
  }

  if (!eboard) {
    const hasPin = Boolean((await getPinState(member.id)).pin_hash);
    return (
      <section className="card mx-auto mt-6 flex w-full max-w-md flex-col gap-4">
        <div aria-hidden="true" className="flex size-12 items-center justify-center rounded-xl bg-brand-soft">
          <svg width="22" height="22" viewBox="0 0 22 22">
            <rect x="4" y="10" width="14" height="9" rx="2" fill="none" stroke="#330066" strokeWidth="1.8" />
            <path d="M7.5 10V7a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="#330066" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="text-xl font-extrabold text-brand">{hasPin ? "Enter your officer PIN" : "Make your officer PIN"}</h1>
        <p className="text-sm leading-relaxed">
          {hasPin
            ? "Your officer tools are locked on this device."
            : "Officer tools are protected by your own PIN, so nobody can use them by picking your name."}
        </p>
        <PinForm mode={hasPin ? "enter" : "create"} next="/eboard" />
        <p className="text-sm text-muted">
          You type it once per device. It stays unlocked as long as you stay signed in (up to {SESSION_DAYS} days, or until you sign
          out). Forgot it? Ask the President or SVP to reset it on the roster.
        </p>
      </section>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Officers" title="E-board">
        <Tag tone="purple">Unlocked on this device</Tag>
      </PageHeader>
      {deniedArea && (
        <p role="alert" className="rounded-xl border border-rose/30 bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          Only the {new Intl.ListFormat("en-US").format(ACCESS[deniedArea])} can open {AREA_LABEL[deniedArea]}.
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        {TOOLS.filter((t) => !t.area || can[t.area]).map((t) => (
          <Link key={t.href} href={t.href} className="card hover:border-brand">
            <h2 className="section-title">{t.title}</h2>
            <p className="mt-1 text-sm text-muted">{t.body}</p>
          </Link>
        ))}
      </div>
      <p className="text-sm text-muted">
        Signed in as {member.position ?? "E-board"}. Tools for other officers (dues, hours, attendance, excuses) only show for the
        positions that run them.
      </p>
      <p className="text-sm text-muted">
        Coming later: weekly reports, proposals and the feedback inbox.
      </p>
    </>
  );
}
