"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireEboard } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isUuid } from "@/lib/data";

export type GroupState = { error?: string; ok?: string };

function refresh() {
  revalidatePath("/eboard/groups");
  revalidatePath("/announcements");
}

/** Makes a group, or saves changes to one when the form has an "id". */
export async function saveGroup(_prev: GroupState, form: FormData): Promise<GroupState> {
  await requireEboard();
  const id = String(form.get("id") ?? "");
  if (id && !isUuid(id)) return { error: "That group couldn't be found." };
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const memberIds = [...new Set(form.getAll("members").map(String).filter(isUuid))];
  if (!name) return { error: "Give the group a name." };
  if (name.length > 60) return { error: "Keep the name under 60 characters." };
  if (!memberIds.length) return { error: "Tick at least one brother." };

  const saved = id
    ? await db().from("member_groups").update({ name }).eq("id", id).select("id").single()
    : await db().from("member_groups").insert({ name }).select("id").single();
  if (saved.error) {
    if (saved.error.code === "23505") return { error: `There's already a group called "${name}".` };
    console.error("Saving group failed:", saved.error.message);
    return { error: "It couldn't be saved. Try again." };
  }
  const groupId = saved.data.id as string;
  check(await db().from("member_group_members").delete().eq("group_id", groupId));
  check(await db().from("member_group_members").insert(memberIds.map((member_id) => ({ group_id: groupId, member_id }))));
  refresh();
  if (id) redirect("/eboard/groups"); // close the edit form
  return { ok: `Saved "${name}" with ${memberIds.length} ${memberIds.length === 1 ? "brother" : "brothers"}.` };
}

export async function deleteGroup(form: FormData): Promise<void> {
  await requireEboard();
  const id = String(form.get("id") ?? "");
  if (!isUuid(id)) return;
  check(await db().from("member_groups").delete().eq("id", id));
  refresh();
}
