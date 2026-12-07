import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireEboard } from "@/lib/session";
import { listMembers } from "@/lib/data";
import { addMember, setMemberActive } from "../actions";

export const metadata: Metadata = { title: "Roster" };

export default function RosterPage() {
  return (
    <Suspense fallback={<Loading label="Loading the roster…" />}>
      <Roster />
    </Suspense>
  );
}

async function Roster() {
  await requireEboard();
  const members = await listMembers({ includeInactive: true });
  const active = members.filter((m) => m.active);
  const inactive = members.filter((m) => !m.active);

  return (
    <>
      <PageHeader eyebrow="E-board" title="Roster">
        <Tag tone="purple">{active.length} active brothers</Tag>
      </PageHeader>
      <div className="flex flex-wrap items-start gap-4">
        <form action={addMember} className="card flex flex-[1_1_300px] flex-col gap-3">
          <h2 className="section-title">Add a brother</h2>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Name (as it should appear)
            <input name="name" required className="field" placeholder="First L." />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Email
            <input name="email" type="email" className="field" placeholder="Optional" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Position
            <input name="position" className="field" placeholder="Leave empty for brothers" />
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input name="is_eboard" type="checkbox" className="size-[18px]" />
            On the E-board
          </label>
          <button className="btn-primary">Add to roster</button>
        </form>
        <section className="card min-w-0 flex-[2_1_440px]">
          <h2 className="section-title mb-2">Active</h2>
          <MemberList members={active} />
          {inactive.length > 0 && (
            <>
              <h2 className="section-title mb-2 mt-6">Inactive (graduated or left)</h2>
              <MemberList members={inactive} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function MemberList({ members }: { members: Awaited<ReturnType<typeof listMembers>> }) {
  return (
    <ul>
      {members.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{m.name}</p>
            <p className="text-sm text-muted">{[m.position, m.email].filter(Boolean).join(" · ") || "Brother"}</p>
          </div>
          {m.is_eboard && <Tag tone="purple">E-board</Tag>}
          <form action={setMemberActive}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="active" value={m.active ? "false" : "true"} />
            <button className="min-h-9 rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft">
              {m.active ? "Deactivate" : "Reactivate"}
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
