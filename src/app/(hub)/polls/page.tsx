import type { Metadata } from "next";
import { Suspense } from "react";
import { PostBody } from "@/components/PostBody";
import { SubmitButton } from "@/components/SubmitButton";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { isPollOpen, listMembers, listPolls, votesForPolls, type Poll, type PollVote } from "@/lib/data";
import { fmtDate, fmtWhen } from "@/lib/time";
import { deletePoll, setPollOpen, vote } from "./actions";
import { PollForm } from "./PollForm";

export const metadata: Metadata = { title: "Polls" };

export default function PollsPage() {
  return (
    <Suspense fallback={<Loading label="Loading polls…" />}>
      <Polls />
    </Suspense>
  );
}

async function Polls() {
  const { member, eboard } = await requireViewer();
  const polls = await listPolls(40);
  const [votes, members] = await Promise.all([
    votesForPolls(polls.map((p) => p.id)),
    eboard ? listMembers({ includeInactive: true }) : Promise.resolve([]),
  ]);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const open = polls.filter(isPollOpen);
  const closed = polls.filter((p) => !isPollOpen(p));

  return (
    <>
      <PageHeader eyebrow="Chapter" title="Polls" />
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_440px] flex-col gap-4">
          {open.length === 0 && (
            <section className="card">
              <p className="text-sm text-muted">No open polls right now.</p>
            </section>
          )}
          {open.map((p) => (
            <PollCard key={p.id} poll={p} votes={votes} me={member.id} eboard={eboard} names={names} />
          ))}
          {closed.length > 0 && <h2 className="section-title mt-2">Closed</h2>}
          {closed.map((p) => (
            <PollCard key={p.id} poll={p} votes={votes} me={member.id} eboard={eboard} names={names} />
          ))}
        </div>
        {eboard && (
          <section className="card flex-[1_1_300px]">
            <h2 className="section-title mb-3">New poll</h2>
            <PollForm />
          </section>
        )}
      </div>
    </>
  );
}

function PollCard({
  poll: p,
  votes,
  me,
  eboard,
  names,
}: {
  poll: Poll;
  votes: PollVote[];
  me: string;
  eboard: boolean;
  names: Map<string, string>;
}) {
  const mine = votes.filter((v) => v.poll_id === p.id);
  const myChoices = new Set(mine.filter((v) => v.member_id === me).map((v) => v.option_id));
  const voters = new Set(mine.map((v) => v.member_id)).size;
  const open = isPollOpen(p);
  const showResults = !open || myChoices.size > 0 || eboard;
  const counts = new Map<string, string[]>();
  for (const v of mine) counts.set(v.option_id, [...(counts.get(v.option_id) ?? []), v.member_id]);
  const top = Math.max(0, ...[...counts.values()].map((c) => c.length));

  return (
    <section className="card flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-2">
        <h3 className="min-w-0 flex-1 text-lg font-bold text-brand">{p.question}</h3>
        {open ? <Tag tone="blue">Open</Tag> : <Tag tone="gray">Closed</Tag>}
        {p.allow_multiple && <Tag tone="purple">Pick any</Tag>}
      </div>
      {p.details && <PostBody text={p.details} />}
      <p className="text-xs text-muted">
        {voters} {voters === 1 ? "brother has" : "brothers have"} voted ·{" "}
        {p.closes_at ? `${open ? "closes" : "closed"} ${fmtWhen(p.closes_at)}` : "open until the E-board closes it"} · posted{" "}
        {fmtDate(p.created_at, { month: "short", day: "numeric" })}
      </p>

      {open && (
        <form action={vote} key={[...myChoices].join()} className="flex flex-col gap-2">
          <input type="hidden" name="poll_id" value={p.id} />
          {p.options.map((o) => (
            <label
              key={o.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
            >
              <input
                type={p.allow_multiple ? "checkbox" : "radio"}
                name="option_id"
                value={o.id}
                defaultChecked={myChoices.has(o.id)}
                required={!p.allow_multiple}
                className="size-[18px] accent-brand"
              />
              {o.label}
            </label>
          ))}
          <div>
            <SubmitButton variant="primary" pendingLabel="Saving…">
              {myChoices.size > 0 ? "Change my vote" : "Vote"}
            </SubmitButton>
          </div>
        </form>
      )}

      {showResults ? (
        <ul className="flex flex-col gap-2">
          {p.options.map((o) => {
            const who = counts.get(o.id) ?? [];
            const pct = voters ? Math.round((who.length / voters) * 100) : 0;
            const leading = who.length > 0 && who.length === top;
            return (
              <li key={o.id} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={leading ? "font-bold" : ""}>
                    {o.label}
                    {myChoices.has(o.id) && <span className="text-muted"> · your pick</span>}
                  </span>
                  <span className="shrink-0 text-muted">
                    {who.length} · {pct}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#efeaf5]">
                  <div className={`h-full rounded-full ${leading ? "bg-gold" : "bg-brand/60"}`} style={{ width: `${pct}%` }} />
                </div>
                {eboard && who.length > 0 && (
                  <p className="text-xs text-muted">{who.map((id) => names.get(id) ?? "Former brother").join(", ")}</p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Vote to see the results.</p>
      )}

      {eboard && (
        <div className="flex flex-wrap gap-2 border-t border-[#efeaf5] pt-3">
          <form action={setPollOpen}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="open" value={open ? "no" : "yes"} />
            <SubmitButton pendingLabel="Saving…">{open ? "Close poll" : "Reopen"}</SubmitButton>
          </form>
          <form action={deletePoll}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton variant="danger" pendingLabel="Deleting…" confirm={`Delete the poll "${p.question}" and all its votes?`}>
              Delete
            </SubmitButton>
          </form>
          <span className="self-center text-xs text-muted">Only E-board sees who voted for what.</span>
        </div>
      )}
    </section>
  );
}
