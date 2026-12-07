import type { Metadata } from "next";
import { fmtBirthday, fmtGraduation } from "@/lib/profile";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { listMembers, membersWithPin } from "@/lib/data";
import { addMember, resetPin, setMemberActive, setMemberEboard } from "../actions";

export const metadata: Metadata = { title: "Roster" };

export default function RosterPage() {
  return (
    <Suspense fallback={<Loading label="Loading the roster…" />}>
      <Roster />
    </Suspense>
  );
}

async function Roster() {
  const { member: viewer } = await requireAccess("roster");
  const [members, pins] = await Promise.all([listMembers({ includeInactive: true }), membersWithPin()]);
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
          <p className="text-sm text-muted">E-board members see the E-board tab and unlock it with their own PIN (made once with the E-board password).</p>
          <button className="btn-primary">Add to roster</button>
        </form>
        <section className="card min-w-0 flex-[2_1_440px]">
          <h2 className="section-title mb-2">Active</h2>
          <MemberList members={active} me={viewer.id} pins={pins} />
          {inactive.length > 0 && (
            <>
              <h2 className="section-title mb-2 mt-6">Inactive (graduated or left)</h2>
              <MemberList members={inactive} me={viewer.id} pins={pins} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function MemberList({ members, me, pins }: { members: Awaited<ReturnType<typeof listMembers>>; me: string; pins: Set<string> }) {
  return (
    <ul>
      {members.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{m.name}</p>
            <p className="text-sm text-muted">{[
                m.position ?? "Brother",
                m.email,
                m.graduation && `Class of ${fmtGraduation(m.graduation)}`,
                m.birthday && `🎂 ${fmtBirthday(m.birthday)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
              {!m.profile_completed_at && m.active && " · profile not filled in yet"}</p>
          </div>
          {m.is_eboard && <Tag tone="purple">E-board</Tag>}
          {m.is_eboard && m.active && (pins.has(m.id) ? <Tag tone="blue">PIN set</Tag> : <Tag tone="gray">No PIN yet</Tag>)}
          {m.is_eboard && pins.has(m.id) && (
            <form action={resetPin}>
              <input type="hidden" name="id" value={m.id} />
              <SubmitButton
                pendingLabel="Resetting…"
                confirm={`Reset ${m.name}'s PIN? They're locked out of officer tools on every device until they make a new one with the E-board password.`}
              >
                Reset PIN
              </SubmitButton>
            </form>
          )}
          {m.id !== me && m.active && (
            <form action={setMemberEboard}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="is_eboard" value={m.is_eboard ? "false" : "true"} />
              <SubmitButton
                pendingLabel="Saving…"
                confirm={m.is_eboard ? `Take ${m.name} off E-board? They lose the E-board tab right away.` : undefined}
              >
                {m.is_eboard ? "Remove from E-board" : "Make E-board"}
              </SubmitButton>
            </form>
          )}
          <form action={setMemberActive}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="active" value={m.active ? "false" : "true"} />
            <SubmitButton
              pendingLabel="Saving…"
              confirm={m.active ? `Deactivate ${m.name}? They'll disappear from the sign-in list. Their history stays.` : undefined}
            >
              {m.active ? "Deactivate" : "Reactivate"}
            </SubmitButton>
          </form>
        </li>
      ))}
    </ul>
  );
}
