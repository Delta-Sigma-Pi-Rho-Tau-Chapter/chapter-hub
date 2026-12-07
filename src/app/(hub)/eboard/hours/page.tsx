import type { Metadata } from "next";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import Link from "next/link";
import { HoursStatusTag, Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { listHours, listMembers, type HoursEntry } from "@/lib/data";
import { dayKey, fmtDueDate } from "@/lib/time";
import { deleteHours, reviewHours } from "../../hours/actions";
import { LogHoursForm } from "../../hours/LogHoursForm";

export const metadata: Metadata = { title: "Approve volunteer hours" };

export default function EboardHoursPage() {
  return (
    <Suspense fallback={<Loading label="Loading volunteer hours…" />}>
      <EboardHours />
    </Suspense>
  );
}

const smallBtn = "min-h-9 rounded-lg border border-line px-3 text-sm font-semibold";

async function EboardHours() {
  const { can } = await requireAccess("hours");
  const [pending, recent, members] = await Promise.all([
    listHours({ status: "pending" }),
    listHours({ limit: 60 }),
    listMembers({ includeInactive: true }),
  ]);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const reviewed = recent.filter((h) => h.status !== "pending").slice(0, 30);

  return (
    <>
      <PageHeader eyebrow="E-board" title="Volunteer hours">
        <div className="flex flex-wrap gap-2">
          <Tag tone={pending.length ? "gold" : "gray"}>{pending.length} waiting</Tag>
          {can.standing && (
            <Link href="/eboard/standing" className="btn-secondary">
              Everyone&apos;s totals
            </Link>
          )}
        </div>
      </PageHeader>
      <div className="flex flex-wrap items-start gap-4">
        <section className="card min-w-0 flex-[2_1_440px]">
          <h2 className="section-title mb-2">Waiting for approval</h2>
          {pending.length === 0 && <p className="text-sm text-muted">All caught up. Nothing to approve.</p>}
          <ul>
            {pending.map((h) => (
              <Row key={h.id} h={h} name={names.get(h.member_id)}>
                <ReviewButton id={h.id} status="approved" className={`${smallBtn} bg-brand text-white hover:bg-brand-mid`}>
                  Approve
                </ReviewButton>
                <ReviewButton id={h.id} status="rejected" className={`${smallBtn} text-rose-ink hover:bg-rose-soft`}>
                  Reject
                </ReviewButton>
              </Row>
            ))}
          </ul>
          <h2 className="section-title mb-2 mt-6">Recently reviewed</h2>
          {reviewed.length === 0 && <p className="text-sm text-muted">Nothing reviewed yet.</p>}
          <ul>
            {reviewed.map((h) => (
              <Row key={h.id} h={h} name={names.get(h.member_id)}>
                <HoursStatusTag status={h.status} />
                <ReviewButton id={h.id} status="pending" className={`${smallBtn} text-brand hover:bg-brand-soft`}>
                  Undo
                </ReviewButton>
                <form action={deleteHours}>
                  <input type="hidden" name="id" value={h.id} />
                  <SubmitButton variant="danger" pendingLabel="Deleting…" confirm="Delete these hours? This can't be undone.">
                    Delete
                  </SubmitButton>
                </form>
              </Row>
            ))}
          </ul>
        </section>
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-1">Log hours for a brother</h2>
          <p className="mb-3 text-sm text-muted">For group service events. These count right away.</p>
          <LogHoursForm today={dayKey(new Date())} members={members.filter((m) => m.active)} />
        </section>
      </div>
    </>
  );
}

function Row({ h, name, children }: { h: HoursEntry; name?: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5">
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="text-sm font-semibold">
          {name ?? "Former brother"} · {h.hours} {h.hours === 1 ? "hour" : "hours"}
        </p>
        <p className="text-sm text-muted">
          {h.organization} · {fmtDueDate(h.served_on)}
          {h.description && ` · ${h.description}`}
        </p>
      </div>
      {children}
    </li>
  );
}

function ReviewButton({ id, status, className, children }: { id: string; status: string; className: string; children: React.ReactNode }) {
  return (
    <form action={reviewHours}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant="none" className={className} pendingLabel="Saving…">
        {children}
      </SubmitButton>
    </form>
  );
}
