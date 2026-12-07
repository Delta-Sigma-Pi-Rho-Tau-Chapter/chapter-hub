"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEboard } from "@/lib/session";
import { db, check } from "@/lib/db";
import { getMember, getObjective, getSettings, type ObjectiveStatus } from "@/lib/data";

export type ObjectiveState = { error?: string; ok?: string };

const STATUSES: ObjectiveStatus[] = ["not_started", "on_track", "at_risk", "done"];
const text = (form: FormData, key: string, max = 2000) => String(form.get(key) ?? "").trim().slice(0, max);

/**
 * Officers write and update their own objectives. The President and SVP (whoever can manage the
 * roster) can add and edit anyone's.
 */
export async function saveObjective(_prev: ObjectiveState, form: FormData): Promise<ObjectiveState> {
  const { member, can } = await requireEboard();
  const lead = can.roster;
  const id = text(form, "id", 40);
  const status = text(form, "status") as ObjectiveStatus;
  const progress = Math.round(Number(text(form, "progress") || 0));
  const row = {
    title: text(form, "title", 300),
    details: text(form, "details") || null,
    status: STATUSES.includes(status) ? status : "not_started",
    progress: Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0,
    update_note: text(form, "update_note") || null,
    updated_at: new Date().toISOString(),
  };
  if (!row.title) return { error: "Write the objective." };
  if (row.status === "done") row.progress = 100;

  if (id) {
    const existing = await getObjective(id);
    if (!existing) return { error: "That objective was deleted." };
    if (existing.owner_id !== member.id && !lead) return { error: "You can only edit your own objectives." };
    check(await db().from("objectives").update(row).eq("id", id));
    revalidatePath("/eboard/objectives");
    redirect(`/eboard/objectives?semester=${encodeURIComponent(existing.semester)}`);
  }

  const ownerId = lead ? text(form, "owner_id", 40) || member.id : member.id;
  const owner = ownerId === member.id ? member : await getMember(ownerId);
  if (!owner || !owner.is_eboard) return { error: "Objectives are for E-board members." };
  const { semester_name } = await getSettings();
  check(await db().from("objectives").insert({ ...row, owner_id: owner.id, semester: semester_name }));
  revalidatePath("/eboard/objectives");
  return { ok: owner.id === member.id ? "Added." : `Added for ${owner.name.split(" ")[0]}.` };
}

export async function deleteObjective(form: FormData): Promise<void> {
  const { member, can } = await requireEboard();
  const existing = await getObjective(text(form, "id", 40));
  if (!existing || (existing.owner_id !== member.id && !can.roster)) return;
  check(await db().from("objectives").delete().eq("id", existing.id));
  revalidatePath("/eboard/objectives");
}
