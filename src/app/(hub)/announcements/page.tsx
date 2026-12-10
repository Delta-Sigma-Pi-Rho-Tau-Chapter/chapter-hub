import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { PostBody } from "@/components/PostBody";
import { SubmitButton } from "@/components/SubmitButton";
import { requireViewer } from "@/lib/session";
import { graduationYears, listAnnouncements, listGroups, listMembers, type Announcement } from "@/lib/data";
import type { AudienceOptions } from "./AudiencePicker";
import { classNames } from "@/lib/pledgeClasses";
import { fmtDate } from "@/lib/time";
import { deleteAnnouncement, setPinned } from "./actions";
import { PostForm } from "./PostForm";
import { emailEnabled } from "@/lib/email";

export const metadata: Metadata = { title: "Announcements" };

type Props = { searchParams: Promise<{ type?: string; edit?: string }> };

export default function AnnouncementsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Loading announcements…" />}>
      <Announcements searchParams={searchParams} />
    </Suspense>
  );
}

const FILTERS = [
  { key: undefined, label: "All" },
  { key: "announcement", label: "Announcements" },
  { key: "newsletter", label: "Newsletters" },
] as const;

async function Announcements({ searchParams }: Props) {
  const { eboard, officer, member } = await requireViewer();
  const { type, edit } = await searchParams;
  const [all, audiences] = await Promise.all([
    listAnnouncements(100, { memberId: member.id, officer: officer || eboard }),
    eboard ? audienceOptions() : null,
  ]);
  const posts = type === "announcement" || type === "newsletter" ? all.filter((p) => p.kind === type) : all;
  const editing = eboard && edit ? all.find((p) => p.id === edit) : undefined;

  return (
    <>
      <PageHeader eyebrow="Chapter news" title="Announcements" />

      {eboard && (
        <section id="post" className={`card ${editing ? "border-2 border-gold" : ""}`}>
          <h2 className="section-title mb-3">{editing ? "Edit post" : "New post"}</h2>
          <PostForm post={editing} canEmail={emailEnabled()} audiences={audiences!} />
        </section>
      )}

      <nav aria-label="Filter posts" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = (type ?? undefined) === f.key || (!f.key && type !== "announcement" && type !== "newsletter");
          return (
            <Link
              key={f.label}
              href={f.key ? `/announcements?type=${f.key}` : "/announcements"}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${active ? "bg-brand text-white" : "bg-white text-brand ring-1 ring-line hover:bg-brand-soft"}`}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {posts.length === 0 && (
        <p className="card text-sm text-muted">
          {all.length === 0 ? "Nothing posted yet. Check back soon." : "Nothing of this type yet."}
        </p>
      )}
      {posts.map((p) => (
        <Post key={p.id} post={p} eboard={eboard} />
      ))}
    </>
  );
}

async function audienceOptions(): Promise<AudienceOptions> {
  const [members, groups] = await Promise.all([listMembers(), listGroups()]);
  const active = new Set(members.map((m) => m.id));
  return {
    everyone: members.length,
    eboard: members.filter((m) => m.is_eboard).length,
    classes: graduationYears(members).map((year) => ({
      year,
      count: members.filter((m) => m.graduation?.startsWith(String(year))).length,
    })),
    pledgeClasses: classNames(members).map((name) => ({ name, count: members.filter((m) => m.pledge_class === name).length })),
    groups: groups.map((g) => ({ id: g.id, name: g.name, count: g.member_ids.filter((id) => active.has(id)).length })),
    members: members.map((m) => ({ id: m.id, name: m.name, detail: [m.pledge_class, m.position].filter(Boolean).join(" · ") || undefined })),
  };
}

function KindBadge({ kind }: { kind: Announcement["kind"] }) {
  return kind === "newsletter" ? <Tag tone="gold">Newsletter</Tag> : <Tag tone="purple">Announcement</Tag>;
}

function Post({ post: p, eboard }: { post: Announcement; eboard: boolean }) {
  const btn = "min-h-9 rounded-lg border border-line px-3 text-sm font-semibold";
  return (
    <article className={`card flex flex-col gap-3 ${p.pinned ? "border-gold" : ""}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-brand">{p.title}</h2>
          <p className="text-sm text-muted">
            {fmtDate(p.created_at, { month: "long", day: "numeric", year: "numeric" })}
            {p.author && ` · ${p.author.name}${p.author.position ? `, ${p.author.position}` : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.audience_label && <Tag tone="gray">For {p.audience_label}</Tag>}
          {p.pinned && <Tag tone="blue">Pinned</Tag>}
          <KindBadge kind={p.kind} />
        </div>
      </header>
      <PostBody text={p.body} />
      {eboard && (
        <div className="flex flex-wrap gap-2 border-t border-[#efeaf5] pt-3">
          <Link href={`/announcements?edit=${p.id}#post`} className={`${btn} flex items-center text-brand hover:bg-brand-soft`}>
            Edit
          </Link>
          <form action={setPinned}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="pinned" value={p.pinned ? "false" : "true"} />
            <SubmitButton pendingLabel={p.pinned ? "Unpinning…" : "Pinning…"}>{p.pinned ? "Unpin" : "Pin"}</SubmitButton>
          </form>
          <form action={deleteAnnouncement}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton variant="danger" pendingLabel="Deleting…" confirm={`Delete "${p.title}"? This can't be undone.`}>
              Delete
            </SubmitButton>
          </form>
        </div>
      )}
    </article>
  );
}
