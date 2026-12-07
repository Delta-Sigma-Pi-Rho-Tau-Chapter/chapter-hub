import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionItemRow } from "@/components/ActionItemRow";
import { PostBody } from "@/components/PostBody";
import { SubmitButton } from "@/components/SubmitButton";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { actionItemsForMeeting, getMeeting, listMembers } from "@/lib/data";
import { dayKey, fmtDate, fmtDueDate } from "@/lib/time";
import { deleteMeeting } from "../actions";
import { ActionItemForm, MeetingForm } from "../MeetingForms";

export const metadata: Metadata = { title: "Meeting" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> };

export default function MeetingPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <MeetingView {...props} />
    </Suspense>
  );
}

async function MeetingView({ params, searchParams }: Props) {
  const { member, eboard } = await requireViewer();
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  const meeting = await getMeeting(id);
  if (!meeting || (meeting.audience === "eboard" && !eboard)) notFound();
  const [items, members] = await Promise.all([actionItemsForMeeting(meeting.id), listMembers({ includeInactive: true })]);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const active = members.filter((m) => m.active);

  if (eboard && edit) {
    return (
      <>
        <PageHeader eyebrow="Edit meeting" title={meeting.title} />
        <section className="card">
          <MeetingForm meeting={meeting} today={dayKey(new Date())} />
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow={fmtDueDate(meeting.held_on)} title={meeting.title}>
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone={meeting.audience === "eboard" ? "purple" : "gray"}>{meeting.audience === "eboard" ? "E-board only" : "Chapter"}</Tag>
          {eboard && (
            <Link href={`/meetings/${meeting.id}?edit=1`} className="btn-secondary">
              Edit
            </Link>
          )}
        </div>
      </PageHeader>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_380px] flex-col gap-4">
          {meeting.agenda && (
            <section className="card">
              <h2 className="section-title mb-2">Agenda</h2>
              <PostBody text={meeting.agenda} />
            </section>
          )}
          <section className="card">
            <h2 className="section-title mb-2">Minutes</h2>
            {meeting.minutes ? <PostBody text={meeting.minutes} /> : <p className="text-sm text-muted">Not written yet.</p>}
            <p className="mt-3 text-xs text-muted">
              Last edited {fmtDate(meeting.updated_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {meeting.author_id && names.get(meeting.author_id) && ` · started by ${names.get(meeting.author_id)}`}
            </p>
          </section>
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section className="card">
            <h2 className="section-title mb-2">Action items</h2>
            {items.length === 0 && <p className="text-sm text-muted">None.</p>}
            <ul>
              {items.map((i) => (
                <ActionItemRow
                  key={i.id}
                  item={i}
                  who={i.owner_id === member.id ? "You" : i.owner_id ? names.get(i.owner_id) : "No one"}
                  canToggle={eboard || i.owner_id === member.id}
                  canDelete={eboard}
                />
              ))}
            </ul>
          </section>
          {eboard && (
            <section className="card">
              <h2 className="section-title mb-3">Add an action item</h2>
              <ActionItemForm meetingId={meeting.id} members={active.map((m) => ({ id: m.id, name: m.name }))} />
              <p className="mt-2 text-xs text-muted">It shows on that brother&apos;s dashboard until they mark it done.</p>
            </section>
          )}
          {eboard && (
            <form action={deleteMeeting}>
              <input type="hidden" name="id" value={meeting.id} />
              <SubmitButton variant="danger" pendingLabel="Deleting…" confirm={`Delete "${meeting.title}" and its action items?`}>
                Delete meeting
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
