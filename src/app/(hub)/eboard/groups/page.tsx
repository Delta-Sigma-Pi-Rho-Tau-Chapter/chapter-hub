import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireEboard } from "@/lib/session";
import { listGroups, listMembers } from "@/lib/data";
import { deleteGroup } from "./actions";
import { GroupForm } from "./GroupForm";

export const metadata: Metadata = { title: "Groups" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default function GroupsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Loading groups…" />}>
      <Groups searchParams={searchParams} />
    </Suspense>
  );
}

async function Groups({ searchParams }: Props) {
  await requireEboard();
  const { edit } = await searchParams;
  const [groups, members] = await Promise.all([listGroups(), listMembers()]);
  const byId = new Map(members.map((m) => [m.id, m]));
  const editing = edit ? groups.find((g) => g.id === edit) : undefined;
  const pickable = members.map((m) => ({ id: m.id, name: m.name, detail: [m.pledge_class, m.position].filter(Boolean).join(" · ") || undefined }));

  return (
    <>
      <PageHeader eyebrow="E-board" title="Groups" />
      <p className="max-w-2xl text-sm text-muted">
        Save groups you send to often, like a committee or a pledge class. When you post an announcement, pick a group
        under &quot;Who is this for?&quot; and only that group sees it (and gets the email, if you send one). E-board,
        graduation classes and hand-picked names don&apos;t need a group.
      </p>

      <section id="group" className={`card ${editing ? "border-2 border-gold" : ""}`}>
        <h2 className="section-title mb-3">{editing ? `Edit "${editing.name}"` : "New group"}</h2>
        <GroupForm members={pickable} group={editing} />
      </section>

      <section className="card">
        <h2 className="section-title mb-1">Saved groups</h2>
        {groups.length === 0 ? (
          <p className="text-sm text-muted">No groups yet.</p>
        ) : (
          <ul>
            {groups.map((g) => {
              const names = g.member_ids.map((id) => byId.get(id)?.name).filter(Boolean) as string[];
              return (
                <li key={g.id} className="flex flex-wrap items-start gap-3 border-t border-[#efeaf5] py-3 first:border-0">
                  <div className="min-w-0 flex-[1_1_220px]">
                    <p className="font-semibold text-brand">
                      {g.name} <span className="text-sm font-normal text-muted">· {names.length}</span>
                    </p>
                    <p className="text-sm text-muted">{names.sort().join(", ") || "No active brothers"}</p>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/eboard/groups?edit=${g.id}#group`} className="flex min-h-9 items-center rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft">
                      Edit
                    </Link>
                    <form action={deleteGroup}>
                      <input type="hidden" name="id" value={g.id} />
                      <SubmitButton variant="danger" pendingLabel="Deleting…" confirm={`Delete the group "${g.name}"? Posts already sent to it stay as they are.`}>
                        Delete
                      </SubmitButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
