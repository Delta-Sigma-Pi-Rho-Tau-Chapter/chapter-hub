import type { Metadata } from "next";
import { fmtBirthday, fmtGraduation } from "@/lib/profile";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { listMembers, membersWithPin } from "@/lib/data";
import Link from "next/link";
import { resetPin, setMemberActive, setMemberEboard, syncClasses } from "../actions";
import { BROTHERS_PAGE, classNames, lastClassSync } from "@/lib/pledgeClasses";
import { fmtDate } from "@/lib/time";
import { BulkAddForm, MemberForm } from "./RosterForms";
import { RosterSearch } from "./RosterSearch";

export const metadata: Metadata = { title: "Roster" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default function RosterPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Loading the roster…" />}>
      <Roster searchParams={searchParams} />
    </Suspense>
  );
}

async function Roster({ searchParams }: Props) {
  const { member: viewer } = await requireAccess("roster");
  const { edit } = await searchParams;
  const [members, pins, sync] = await Promise.all([listMembers({ includeInactive: true }), membersWithPin(), lastClassSync()]);
  const classes = classNames(members);
  const active = members.filter((m) => m.active);
  const inactive = members.filter((m) => !m.active);
  const editing = edit ? members.find((m) => m.id === edit) : undefined;

  return (
    <>
      <PageHeader eyebrow="E-board" title="Roster">
        <Tag tone="purple">{active.length} active brothers</Tag>
      </PageHeader>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex flex-[1_1_300px] flex-col gap-4">
          <section className="card flex flex-col gap-3">
            <h2 className="section-title">{editing ? `Edit ${editing.name}` : "Add a brother"}</h2>
            <MemberForm
              member={
                editing && {
                  id: editing.id,
                  name: editing.name,
                  email: editing.email,
                  position: editing.position,
                  is_eboard: editing.is_eboard,
                  pledge_class: editing.pledge_class,
                }
              }
              isSelf={editing?.id === viewer.id}
              classes={classes}
            />
            <p className="text-sm text-muted">
              E-board members see the E-board tab. Their PIN unlocks it (they make it once with the E-board password).
            </p>
          </section>
          {!editing && (
            <section className="card flex flex-col gap-3">
              <h2 className="section-title">Add a pledge class</h2>
              <BulkAddForm classes={classes} />
            </section>
          )}
          <section className="card flex flex-col gap-2">
            <h2 className="section-title">Pledge classes</h2>
            <p className="text-sm text-muted">
              Read from{" "}
              <a href={BROTHERS_PAGE} target="_blank" rel="noreferrer" className="font-semibold text-navy hover:underline">
                rutgersdsp.org/brothers
              </a>{" "}
              every morning, so a new class shows up here once it&apos;s on the website.
            </p>
            {sync.note && (
              <p className="text-sm">
                <span className="font-semibold">
                  Last read {sync.at ? fmtDate(sync.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}:
                </span>{" "}
                {sync.note}
              </p>
            )}
            <form action={syncClasses}>
              <SubmitButton pendingLabel="Reading the website…">Read the website now</SubmitButton>
            </form>
          </section>
        </div>
        <section className="card min-w-0 flex-[2_1_440px]">
          <h2 className="section-title mb-2">Active</h2>
          <RosterSearch>
            <MemberList members={active} me={viewer.id} pins={pins} editing={editing?.id} />
          </RosterSearch>
          {inactive.length > 0 && (
            <>
              <h2 className="section-title mb-2 mt-6">Inactive (graduated or left)</h2>
              <MemberList members={inactive} me={viewer.id} pins={pins} editing={editing?.id} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function MemberList({
  members,
  me,
  pins,
  editing,
}: {
  members: Awaited<ReturnType<typeof listMembers>>;
  me: string;
  pins: Set<string>;
  editing?: string;
}) {
  return (
    <ul>
      {members.map((m) => (
        <li
          key={m.id}
          data-name={`${m.name} ${m.position ?? ""} ${m.pledge_class ?? ""}`.toLowerCase()}
          className={`flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5 ${editing === m.id ? "-mx-2 rounded-lg bg-gold-soft px-2" : ""}`}
        >
          <div className="min-w-0 flex-[1_1_220px]">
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
          {m.pledge_class && <Tag tone="gold">{m.pledge_class}</Tag>}
          {m.is_eboard && <Tag tone="purple">E-board</Tag>}
          <Link
            href={`/eboard/roster?edit=${m.id}`}
            className="flex min-h-9 items-center rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft"
          >
            Edit
          </Link>
          {m.active && (pins.has(m.id) ? <Tag tone="blue">PIN set</Tag> : <Tag tone="gray">No PIN yet</Tag>)}
          {pins.has(m.id) && (
            <form action={resetPin}>
              <input type="hidden" name="id" value={m.id} />
              <SubmitButton
                pendingLabel="Resetting…"
                confirm={`Reset ${m.name}'s PIN? They're signed out on every device and make a new PIN the next time they pick their name.`}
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
