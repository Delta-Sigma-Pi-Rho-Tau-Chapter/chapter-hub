import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { ExcuseStatusTag, Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { listExcuses, listMembers, type Excuse } from "@/lib/data";
import { fmtDate, fmtWhen } from "@/lib/time";
import { reviewExcuse } from "../../attendance/actions";

export const metadata: Metadata = { title: "Excuse requests" };

export default function EboardExcusesPage() {
  return (
    <Suspense fallback={<Loading label="Loading excuse requests…" />}>
      <EboardExcuses />
    </Suspense>
  );
}

async function EboardExcuses() {
  await requireAccess("excuses");
  const [pending, reviewed, members] = await Promise.all([
    listExcuses({ status: "pending" }),
    listExcuses({ limit: 40 }),
    listMembers({ includeInactive: true }),
  ]);
  const names = new Map(members.map((m) => [m.id, m.name]));

  return (
    <>
      <PageHeader eyebrow="E-board" title="Excuse requests">
        <Tag tone={pending.length ? "gold" : "gray"}>{pending.length} waiting</Tag>
      </PageHeader>
      <section className="card">
        <h2 className="section-title mb-2">Waiting for a decision</h2>
        {pending.length === 0 && <p className="text-sm text-muted">All caught up.</p>}
        <ul>
          {pending.map((x) => (
            <Row key={x.id} x={x} name={names.get(x.member_id)}>
              <Review id={x.id} status="approved" variant="primary">
                Excuse
              </Review>
              <Review id={x.id} status="denied" variant="danger">
                Deny
              </Review>
            </Row>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="section-title mb-2">Recently decided</h2>
        {reviewed.length === 0 && <p className="text-sm text-muted">Nothing yet.</p>}
        <ul>
          {reviewed.map((x) => (
            <Row key={x.id} x={x} name={names.get(x.member_id)}>
              <ExcuseStatusTag status={x.status} />
              <Review id={x.id} status="pending" variant="plain">
                Undo
              </Review>
            </Row>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Excusing someone marks them &ldquo;Excused&rdquo; on that event&apos;s attendance. You can still change it on the{" "}
          <Link href="/attendance" className="font-semibold text-navy">
            attendance
          </Link>{" "}
          page.
        </p>
      </section>
    </>
  );
}

function Row({ x, name, children }: { x: Excuse; name?: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5 first:border-t-0">
      <div className="min-w-0 flex-[1_1_260px]">
        <p className="text-sm font-semibold">
          {name ?? "Former brother"} · {x.event?.title ?? "Deleted event"}
        </p>
        <p className="text-sm text-muted">
          {x.event ? fmtWhen(x.event.starts_at) : ""} · asked {fmtDate(x.created_at, { month: "short", day: "numeric" })}
        </p>
        <p className="mt-0.5 text-sm">&ldquo;{x.reason}&rdquo;</p>
      </div>
      {children}
    </li>
  );
}

function Review({
  id,
  status,
  variant,
  children,
}: {
  id: string;
  status: string;
  variant: "primary" | "danger" | "plain";
  children: ReactNode;
}) {
  return (
    <form action={reviewExcuse}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant={variant} pendingLabel="Saving…">
        {children}
      </SubmitButton>
    </form>
  );
}
