"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireEboard } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isUuid } from "@/lib/data";
import { emailAnnouncement } from "@/lib/notify";

export type PostState = { error?: string; ok?: boolean; emailed?: number };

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
  const r = id
    ? await db().from("announcements").update(row).eq("id", id).select("id").single()
    : await db().from("announcements").insert({ ...row, author_id: member.id }).select("id").single();
  if (r.error) {
    console.error("Saving announcement failed:", r.error.message);
    return { error: "It couldn't be posted. Try again, or tell whoever runs the site." };
  }
  refresh();
  if (id) redirect("/announcements"); // close the edit form
  // New posts only: email it out if the officer ticked the box.
  const emailed = form.get("email") === "on" ? await emailAnnouncement({ id: r.data.id, title, body, kind }) : undefined;
  return { ok: true, emailed };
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
