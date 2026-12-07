import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PostBody } from "@/components/PostBody";
import { SubmitButton } from "@/components/SubmitButton";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireEboard } from "@/lib/session";
import { getSettings, listMembers, listObjectives, objectiveSemesters, type Objective, type ObjectiveStatus } from "@/lib/data";
import { fmtDate } from "@/lib/time";
import { deleteObjective } from "./actions";
import { STATUS_LABEL } from "@/config/objectives";
import { ObjectiveForm } from "./ObjectiveForm";

export const metadata: Metadata = { title: "Semester objectives" };

type Props = { searchParams: Promise<{ semester?: string; edit?: string }> };

export default function ObjectivesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Objectives searchParams={searchParams} />
    </Suspense>
  );
}

const TONE: Record<ObjectiveStatus, "gray" | "blue" | "red" | "purple"> = {
  not_started: "gray",
  on_track: "blue",
  at_risk: "red",
  done: "purple",
};

async function Objectives({ searchParams }: Props) {
  const { member, can } = await requireEboard();
  const lead = can.roster;
  const [settings, members, semesters] = await Promise.all([getSettings(), listMembers({ includeInactive: true }), objectiveSemesters()]);
  const { semester: asked, edit } = await searchParams;
  const current = settings.semester_name;
  const semester = asked && semesters.includes(asked) ? asked : current;
  const isCurrent = semester === current;
  const objectives = await listObjectives(semester);
  const editing = edit ? objectives.find((o) => o.id === edit && (o.owner_id === member.id || lead)) : undefined;
  const here = `/eboard/objectives${isCurrent ? "" : `?semester=${encodeURIComponent(semester)}`}`;

  // One group per officer: current E-board first (by position), then anyone else who had objectives.
  const officers = members.filter((m) => m.is_eboard && m.active);
  const byOwner = new Map<string, Objective[]>();
  for (const o of objectives) byOwner.set(o.owner_id, [...(byOwner.get(o.owner_id) ?? []), o]);
  const ownerIds = [
    member.id,
    ...officers.map((m) => m.id).filter((id) => id !== member.id),
    ...[...byOwner.keys()].filter((id) => !officers.some((m) => m.id === id) && id !== member.id),
  ];
  const groups = ownerIds
    .map((id) => ({ m: members.find((x) => x.id === id), items: byOwner.get(id) ?? [] }))
    .filter((g) => g.m && (isCurrent ? g.m.is_eboard || g.items.length : g.items.length));
  const done = objectives.filter((o) => o.status === "done").length;
  const atRisk = objectives.filter((o) => o.status === "at_risk").length;
  const pastSemesters = [current, ...semesters.filter((s) => s !== current)];

  return (
    <>
      <PageHeader eyebrow={`E-board · ${semester}`} title="Semester objectives">
        <div className="flex flex-wrap gap-2">
          <Tag tone="purple">
            {done} of {objectives.length} done
          </Tag>
          {atRisk > 0 && <Tag tone="red">{atRisk} at risk</Tag>}
        </div>
      </PageHeader>

      {pastSemesters.length > 1 && (
        <nav aria-label="Semester" className="flex flex-wrap gap-2">
          {pastSemesters.map((s) => (
            <Link
              key={s}
              href={s === current ? "/eboard/objectives" : `/eboard/objectives?semester=${encodeURIComponent(s)}`}
              aria-current={s === semester ? "page" : undefined}
              className={`tag ${s === semester ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}
            >
              {s}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-4">
          {groups.map(({ m, items }) => (
            <section key={m!.id} className="card">
              <h2 className="section-title">
                {m!.id === member.id ? "You" : m!.name}
                {m!.position && <span className="ml-2 text-sm font-semibold text-muted">{m!.position}</span>}
              </h2>
              {items.length === 0 && <p className="mt-1 text-sm text-muted">No objectives yet.</p>}
              <ul>
                {items.map((o) => {
                  const mayEdit = o.owner_id === member.id || lead;
                  return (
                    <li
                      key={o.id}
                      className={`flex flex-col gap-2 border-t border-[#efeaf5] py-3 first:border-t-0 ${editing?.id === o.id ? "-mx-2 rounded-lg bg-gold-soft px-2" : ""}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 flex-[1_1_200px] font-semibold">{o.title}</p>
                        <Tag tone={TONE[o.status]}>{STATUS_LABEL[o.status]}</Tag>
                      </div>
                      <div className="flex items-center gap-3">
                        <div
                          className="h-2 flex-1 overflow-hidden rounded-full bg-[#efeaf5]"
                          role="progressbar"
                          aria-valuenow={o.progress}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${o.title} progress`}
                        >
                          <div className={`h-full rounded-full ${o.status === "at_risk" ? "bg-rose" : "bg-brand"}`} style={{ width: `${o.progress}%` }} />
                        </div>
                        <span className="w-10 text-right text-sm font-semibold text-muted">{o.progress}%</span>
                      </div>
                      {o.details && <PostBody text={o.details} />}
                      {o.update_note && (
                        <p className="rounded-lg bg-canvas px-3 py-2 text-sm">
                          <span className="font-semibold">Update:</span> {o.update_note}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted">Updated {fmtDate(o.updated_at, { month: "short", day: "numeric" })}</span>
                        {mayEdit && (
                          <>
                            <Link
                              href={`${here}${here.includes("?") ? "&" : "?"}edit=${o.id}`}
                              scroll={false}
                              className="ml-auto flex min-h-9 items-center rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft"
                            >
                              Update
                            </Link>
                            <form action={deleteObjective}>
                              <input type="hidden" name="id" value={o.id} />
                              <SubmitButton variant="danger" pendingLabel="Deleting…" confirm={`Delete "${o.title}"?`}>
                                Delete
                              </SubmitButton>
                            </form>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {(editing || isCurrent) && (
          <section className="card flex-[1_1_320px] md:sticky md:top-4">
            <h2 className="section-title mb-3">{editing ? "Update objective" : "Add an objective"}</h2>
            <ObjectiveForm
              objective={editing}
              me={member.id}
              cancelHref={here}
              owners={lead ? officers.map((o) => ({ id: o.id, label: `${o.name}${o.position ? ` (${o.position})` : ""}` })) : undefined}
            />
            {!editing && (
              <p className="mt-2 text-xs text-muted">
                Saved under {current}. Change the semester name in Chapter settings when a new one starts.
                {lead ? " As President/SVP you can add and edit anyone's." : " You can edit your own; all of E-board can read them."}
              </p>
            )}
          </section>
        )}
      </div>
    </>
  );
}
