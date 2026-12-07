"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEboard, requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { getActionItem, getMember, getMeeting, isUuid } from "@/lib/data";

export type MeetingState = { error?: string; ok?: string };

const text = (form: FormData, key: string, max = 20_000) => String(form.get(key) ?? "").trim().slice(0, max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function refresh(id?: string) {
  revalidatePath("/meetings");
  if (id) revalidatePath(`/meetings/${id}`);
  revalidatePath("/");
}

/** Create a meeting, or save changes to one. Any officer can write minutes. */
export async function saveMeeting(_prev: MeetingState, form: FormData): Promise<MeetingState> {
  const { member } = await requireEboard();
  const id = text(form, "id", 40);
  const row = {
    title: text(form, "title", 200),
    audience: text(form, "audience") === "chapter" ? "chapter" : "eboard",
    held_on: text(form, "held_on", 10),
    agenda: text(form, "agenda") || null,
    minutes: text(form, "minutes") || null,
  };
  if (!row.title) return { error: "Give the meeting a name, like “Chapter meeting”." };
  if (!isDate(row.held_on)) return { error: "Pick the meeting date." };

  if (id) {
    if (!(await getMeeting(id))) return { error: "That meeting was deleted." };
    check(await db().from("meetings").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id));
    refresh(id);
    redirect(`/meetings/${id}`);
  }
  const created = check(await db().from("meetings").insert({ ...row, author_id: member.id }).select("id").single()) as { id: string };
  refresh();
  redirect(`/meetings/${created.id}`);
}

export async function deleteMeeting(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id", 40);
  if (!isUuid(id)) return;
  check(await db().from("meetings").delete().eq("id", id));
  refresh();
  redirect("/meetings");
}

/** Give a brother something to do, usually from a meeting. */
export async function addActionItem(_prev: MeetingState, form: FormData): Promise<MeetingState> {
  await requireEboard();
  const meetingId = text(form, "meeting_id", 40);
  const title = text(form, "title", 300);
  const ownerId = text(form, "owner_id", 40);
  const due = text(form, "due_on", 10);
  if (!title) return { error: "Say what needs doing." };
  if (!(await getMeeting(meetingId))) return { error: "That meeting was deleted." };
  const owner = ownerId ? await getMember(ownerId) : null;
  if (!owner) return { error: "Pick who's doing it." };
  if (due && !isDate(due)) return { error: "That due date doesn't look right." };
  check(await db().from("action_items").insert({ meeting_id: meetingId, title, owner_id: owner.id, due_on: due || null }));
  refresh(meetingId);
  return { ok: `Added for ${owner.name.split(" ")[0]}.` };
}

/** The brother it's assigned to (or any officer) marks it done, or not done. */
export async function setActionItemDone(form: FormData): Promise<void> {
  const { member, eboard } = await requireViewer();
  const item = await getActionItem(text(form, "id", 40));
  if (!item || (item.owner_id !== member.id && !eboard)) return;
  const done = text(form, "done") === "1";
  check(await db().from("action_items").update({ done_at: done ? new Date().toISOString() : null }).eq("id", item.id));
  refresh(item.meeting_id ?? undefined);
}

export async function deleteActionItem(form: FormData): Promise<void> {
  await requireEboard();
  const item = await getActionItem(text(form, "id", 40));
  if (!item) return;
  check(await db().from("action_items").delete().eq("id", item.id));
  refresh(item.meeting_id ?? undefined);
}
