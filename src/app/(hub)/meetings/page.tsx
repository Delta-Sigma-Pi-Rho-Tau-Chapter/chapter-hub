import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ActionItemRow } from "@/components/ActionItemRow";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { listMeetings, openActionCounts, openActionItemsFor } from "@/lib/data";
import { dayKey, fmtDueDate } from "@/lib/time";
import { MeetingForm } from "./MeetingForms";

export const metadata: Metadata = { title: "Meetings" };

export default function MeetingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Meetings />
    </Suspense>
  );
}

async function Meetings() {
  const { member, eboard } = await requireViewer();
  const [meetings, mine, counts] = await Promise.all([listMeetings(eboard), openActionItemsFor(member.id), openActionCounts()]);
  return (
    <>
      <PageHeader eyebrow="Chapter" title="Meetings" />
      {mine.length > 0 && (
        <section className="card">
          <h2 className="section-title mb-2">Your action items</h2>
          <ul>
            {mine.map((i) => (
              <ActionItemRow key={i.id} item={i} canToggle showMeeting={eboard || i.meeting?.audience === "chapter"} />
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <section className="card min-w-0 flex-[2_1_380px]">
          <h2 className="section-title mb-2">Agendas and minutes</h2>
          {meetings.length === 0 && <p className="text-sm text-muted">No meetings posted yet.</p>}
          <ul>
            {meetings.map((m) => (
              <li key={m.id} className="border-t border-[#efeaf5] first:border-t-0">
                <Link href={`/meetings/${m.id}`} className="-mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-brand-soft">
                  <div className="min-w-0 flex-[1_1_200px]">
                    <p className="text-sm font-semibold">{m.title}</p>
                    <p className="text-sm text-muted">
                      {fmtDueDate(m.held_on)}
                      {!m.minutes && " · no minutes yet"}
                    </p>
                  </div>
                  {counts.get(m.id) ? <Tag tone="gold">{counts.get(m.id)} open</Tag> : null}
                  {eboard && <Tag tone={m.audience === "eboard" ? "purple" : "gray"}>{m.audience === "eboard" ? "E-board" : "Chapter"}</Tag>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {eboard && (
          <section className="card flex-[1_1_320px]">
            <h2 className="section-title mb-3">New meeting</h2>
            <MeetingForm today={dayKey(new Date())} />
          </section>
        )}
      </div>
    </>
  );
}
