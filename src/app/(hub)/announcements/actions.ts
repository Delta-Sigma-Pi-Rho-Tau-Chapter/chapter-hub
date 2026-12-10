"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireEboard } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isUuid } from "@/lib/data";
import { emailAnnouncement } from "@/lib/notify";
import { resolveAudience, saveAudience } from "@/lib/audience";

export type PostState = { error?: string; ok?: boolean; emailed?: number; audience?: string | null; postedAt?: number };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function refresh() {
  revalidatePath("/announcements");
  revalidatePath("/");
}

/** Posts a new announcement, or saves changes to one when the form has an "id". */
export async function saveAnnouncement(_prev: PostState, form: FormData): Promise<PostState> {
  const { member } = await requireEboard();
  const id = text(form, "id");
  if (id && !isUuid(id)) return { error: "That post couldn't be found." };
  const title = text(form, "title");
  const body = text(form, "body");
  const kind = text(form, "kind") === "newsletter" ? "newsletter" : "announcement";
  if (!title) return { error: "Give it a title." };
  if (!body) return { error: "Write something in the message." };
  if (title.length > 200 || body.length > 20_000) return { error: "That's too long." };

  const row = { title, body, kind, pinned: form.get("pinned") === "on" };
  // Who it's for is set when posting and stays the same when the post is edited.
  const audience = id ? null : await resolveAudience(text(form, "audience"), form.getAll("people").map(String));
  if (audience && "error" in audience) return { error: audience.error };
  const r = id
    ? await db().from("announcements").update(row).eq("id", id).select("id").single()
    : await db()
        .from("announcements")
        .insert({ ...row, author_id: member.id, audience_label: audience?.label ?? null })
        .select("id")
        .single();
  if (r.error) {
    console.error("Saving announcement failed:", r.error.message);
    return { error: "It couldn't be posted. Try again, or tell whoever runs the site." };
  }
  if (id) {
    refresh();
    redirect("/announcements"); // close the edit form
  }
  if (!audience) return { error: "Pick who this is for." };
  if (audience.label) await saveAudience(r.data.id, audience.members);
  refresh();
  // Email it out if the officer ticked the box.
  const emailed =
    form.get("email") === "on"
      ? await emailAnnouncement({ id: r.data.id, title, body, kind, audience: audience.label }, audience.members)
      : undefined;
  return { ok: true, emailed, audience: audience.label, postedAt: Date.now() };
}

export async function setPinned(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("announcements").update({ pinned: form.get("pinned") === "true" }).eq("id", id));
  refresh();
}

export async function deleteAnnouncement(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("announcements").delete().eq("id", id));
  refresh();
}
