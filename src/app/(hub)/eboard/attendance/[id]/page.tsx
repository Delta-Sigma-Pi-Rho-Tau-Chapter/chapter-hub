import type { Metadata } from "next";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Loading, PageHeader, StatusTag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { attendanceForEvent, getEvent, listMembers, type AttendanceStatus } from "@/lib/data";
import { fmtWhen } from "@/lib/time";
import { setAttendance } from "../../actions";
import { QrPanel } from "./QrPanel";

export const metadata: Metadata = { title: "Take attendance" };

type Props = { params: Promise<{ id: string }> };

export default function TakeAttendancePage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <TakeAttendance {...props} />
    </Suspense>
  );
}

const BUTTONS: { status: AttendanceStatus | "clear"; label: string }[] = [
  { status: "present", label: "Present" },
  { status: "excused", label: "Excused" },
  { status: "absent", label: "Absent" },
  { status: "clear", label: "Clear" },
];

async function TakeAttendance({ params }: Props) {
  await requireAccess("attendance");
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) notFound();
  const [members, statuses] = await Promise.all([listMembers(), attendanceForEvent(event.id)]);

  return (
    <>
      <PageHeader eyebrow={`Take attendance · ${fmtWhen(event.starts_at)}`} title={event.title}>
        <Link href="/attendance" className="btn-secondary">
          Back to attendance
        </Link>
      </PageHeader>
      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-3 text-center">Live check-in</h2>
          <QrPanel eventId={event.id} />
        </section>
        <section className="card min-w-0 flex-[2_1_460px]">
          <h2 className="section-title mb-1">Roster</h2>
          <p className="mb-2 text-sm text-muted">
            Mark excused absences here. Refresh the page to see new check-ins.
          </p>
          <ul>
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 border-t border-[#efeaf5] py-2">
                <span className="min-w-36 flex-1 text-sm font-semibold">{m.name}</span>
                <StatusTag status={statuses.get(m.id)} />
                <form action={setAttendance} className="flex gap-1">
                  <input type="hidden" name="event_id" value={event.id} />
                  <input type="hidden" name="member_id" value={m.id} />
                  {BUTTONS.map((b) => (
                    <SubmitButton
                      key={b.status}
                      name="status"
                      value={b.status}
                      variant="none"
                      pendingLabel="…"
                      className="min-h-9 rounded-md border border-line px-2.5 text-xs font-semibold text-brand hover:bg-brand-soft"
                    >
                      {b.label}
                    </SubmitButton>
                  ))}
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
