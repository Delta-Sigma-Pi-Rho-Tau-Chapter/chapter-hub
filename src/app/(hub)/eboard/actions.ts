"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { readSession, requireAccess, requireEboard, writeSession } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isUuid, listMembers, type AttendanceStatus, type EventKind } from "@/lib/data";
import { dayKey, njLocalToIso } from "@/lib/time";
import type { FormState } from "../../login/actions";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

// ---------- Lock ----------
// Unlocking is done with each officer's own PIN: see src/app/login/pin/actions.ts.

export async function lockEboard(): Promise<void> {
  const session = await readSession();
  if (session) await writeSession({ ...session, e: 0, ev: "" });
  redirect("/");
}

// ---------- Roster ----------

export async function addMember(form: FormData): Promise<void> {
  await requireAccess("roster");
  const name = text(form, "name");
  if (!name) return;
  check(
    await db()
      .from("members")
      .insert({
        name,
        email: text(form, "email") || null,
        position: text(form, "position") || null,
        is_eboard: form.get("is_eboard") === "on",
      }),
  );
  revalidatePath("/eboard/roster");
}

export async function setMemberActive(form: FormData): Promise<void> {
  await requireAccess("roster");
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("members").update({ active: form.get("active") === "true" }).eq("id", id));
  revalidatePath("/eboard/roster");
}

/** Adds or removes someone from the E-board list (who sees the E-board tab). */
/** Clears a brother's PIN (forgotten, or someone else made it). They make a new one next time they pick their name. */
export async function resetPin(form: FormData): Promise<void> {
  await requireAccess("roster");
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("members").update({ pin_hash: null, pin_failed: 0, pin_locked_until: null }).eq("id", id));
  revalidatePath("/eboard/roster");
}

export async function setMemberEboard(form: FormData): Promise<void> {
  const { member } = await requireAccess("roster");
  const id = text(form, "id");
  if (!isUuid(id) || id === member.id) return; // nobody removes themselves by accident
  check(await db().from("members").update({ is_eboard: form.get("is_eboard") === "true" }).eq("id", id));
  revalidatePath("/eboard/roster");
}

// ---------- Events ----------

const KINDS: EventKind[] = ["chapter", "social", "service", "professional", "deadline", "rush"];

/** Adds an event, or updates one when the form has an "id" (the Edit button). */
export async function addEvent(_prev: FormState, form: FormData): Promise<FormState> {
  await requireEboard();
  const id = text(form, "id");
  if (id && !isUuid(id)) return { error: "That event couldn't be found." };
  const title = text(form, "title");
  const kind = text(form, "kind") as EventKind;
  if (!title) return { error: "Give the event a name." };
  if (!KINDS.includes(kind)) return { error: "Pick an event type." };
  let startsAt: string;
  try {
    startsAt = njLocalToIso(text(form, "starts_at"));
  } catch {
    return { error: "Pick a date and time." };
  }
  const row = {
    title,
    kind,
    starts_at: startsAt,
    location: text(form, "location") || null,
    attendance_required: form.get("attendance_required") === "on",
  };
  const result = id ? await db().from("events").update(row).eq("id", id) : await db().from("events").insert(row);
  if (result.error) {
    console.error("Saving event failed:", result.error.message);
    return { error: "The event couldn't be saved. Try again, or tell whoever runs the site." };
  }
  revalidatePath("/calendar");
  revalidatePath("/");
  revalidatePath("/attendance");
  if (id) redirect(`/calendar?month=${dayKey(startsAt).slice(0, 7)}`); // close the edit form
  return {};
}

export async function deleteEvent(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("events").delete().eq("id", id));
  revalidatePath("/calendar");
  revalidatePath("/");
}

// ---------- Attendance ----------

const STATUSES: AttendanceStatus[] = ["present", "excused", "absent"];

export async function setAttendance(form: FormData): Promise<void> {
  await requireAccess("attendance");
  const eventId = text(form, "event_id");
  const memberId = text(form, "member_id");
  const status = text(form, "status");
  if (!isUuid(eventId) || !isUuid(memberId)) return;
  if (status === "clear") {
    check(await db().from("attendance").delete().eq("event_id", eventId).eq("member_id", memberId));
  } else if (STATUSES.includes(status as AttendanceStatus)) {
    check(
      await db()
        .from("attendance")
        .upsert({ event_id: eventId, member_id: memberId, status, recorded_at: new Date().toISOString() }),
    );
  }
  revalidatePath(`/eboard/attendance/${eventId}`);
}

// ---------- Dues ----------

export async function addCharge(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAccess("dues");
  const title = text(form, "title");
  const amount = Math.round(Number(text(form, "amount").replace(/[$,]/g, "")) * 100);
  const due = text(form, "due_date") || null;
  if (!title) return { error: "Give the charge a name." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount like 60 or 95.50." };
  const charge = check(
    await db().from("charges").insert({ title, amount_cents: amount, due_date: due }).select("id").single(),
  ) as { id: string };
  const chosen = form.getAll("member_ids").map(String).filter(isUuid);
  const memberIds = chosen.length > 0 ? chosen : (await listMembers()).map((m) => m.id);
  if (memberIds.length > 0) {
    check(
      await db()
        .from("member_charges")
        .insert(memberIds.map((member_id) => ({ charge_id: charge.id, member_id }))),
    );
  }
  revalidatePath("/eboard/dues");
  revalidatePath("/dues");
  return {};
}

export async function setPaid(form: FormData): Promise<void> {
  await requireAccess("dues");
  const id = text(form, "id");
  if (!isUuid(id)) return;
  const paid = form.get("paid") === "true";
  check(
    await db()
      .from("member_charges")
      .update({ paid, paid_at: paid ? new Date().toISOString() : null })
      .eq("id", id),
  );
  revalidatePath("/eboard/dues");
  revalidatePath("/dues");
}
