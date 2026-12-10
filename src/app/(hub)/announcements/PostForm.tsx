"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import type { AnnouncementKind } from "@/lib/data";
import { saveAnnouncement, type PostState } from "./actions";
import { AudiencePicker, type AudienceOptions } from "./AudiencePicker";

type Editable = { id: string; title: string; body: string; kind: AnnouncementKind; pinned: boolean };

/** Write a new post, or edit `post` when given. */
export function PostForm({ post, canEmail, audiences }: { post?: Editable; canEmail?: boolean; audiences: AudienceOptions }) {
  const [state, action, pending] = useActionState<PostState, FormData>(saveAnnouncement, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form
      key={post?.id ?? "new"}
      ref={form}
      onSubmit={(e) => {
        // Submit by hand so a mistake (like no names ticked) does not wipe what was typed.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-3"
    >
      {post && <input type="hidden" name="id" value={post.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Title
          <input name="title" required maxLength={200} className="field" defaultValue={post?.title} placeholder="Formal tickets on sale" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Type
          <select name="kind" className="field" defaultValue={post?.kind ?? "announcement"}>
            <option value="announcement">Announcement</option>
            <option value="newsletter">Newsletter</option>
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Message
        <textarea
          name="body"
          required
          rows={post ? 10 : 6}
          className="field py-2 leading-relaxed"
          defaultValue={post?.body}
          placeholder={"Write it the way you'd text the chapter.\nBlank lines start new paragraphs, and links become clickable."}
        />
      </label>
      <label className="flex items-center gap-2.5 text-sm">
        <input name="pinned" type="checkbox" className="size-[18px]" defaultChecked={post?.pinned} />
        Pin to the top (and to everyone&apos;s dashboard)
      </label>
      {!post && <AudiencePicker key={state.postedAt ?? 0} options={audiences} />}
      {canEmail && !post && (
        <label className="flex items-center gap-2.5 text-sm">
          <input name="email" type="checkbox" className="size-[18px]" />
          Also email it to them (anyone who turned announcement emails off won&apos;t get it)
        </label>
      )}
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && (
        <p role="status" className="text-sm font-semibold text-navy">
          {state.audience ? `Posted for ${state.audience}` : "Posted"}
          {state.emailed === undefined ? "." : ` and emailed to ${state.emailed} ${state.emailed === 1 ? "brother" : "brothers"}.`}
        </p>
      )}
      <div className="flex gap-2">
        <button disabled={pending} className="btn-primary flex-1">
          {post ? (pending ? "Saving…" : "Save changes") : pending ? "Posting…" : "Post"}
        </button>
        {post && (
          <Link href="/announcements" className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
