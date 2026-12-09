"use server";

import { revalidatePath } from "next/cache";
import { requireAccess, requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { getEvent, isUuid, type ExcuseStatus } from "@/lib/data";
import { emailDecision } from "@/lib/notify";
import { fmtWhen } from "@/lib/time";

export type ExcuseFormState = { error?: string; ok?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

// Brothers can ask up to this long after an event (for emergencies) and any time before it.
const LATE_DAYS = 7;

function refresh(eventId?: string) {
  revalidatePath("/attendance");
  revalidatePath("/eboard/excuses");
  revalidatePath("/eboard/standing");
  revalidatePath("/");
  if (eventId) revalidatePath(`/eboard/attendance/${eventId}`);
}

/** A brother asks to be excused from a required event. */
export async function requestExcuse(_prev: ExcuseFormState, form: FormData): Promise<ExcuseFormState> {
  const { member } = await requireViewer();
  const eventId = text(form, "event_id");
  const reason = text(form, "reason").slice(0, 1000);
  const event = await getEvent(eventId);
  if (!event) return { error: "Pick an event." };
  if (!event.attendance_required) return { error: "That event doesn't require attendance, so there's nothing to excuse." };
  if (new Date(event.starts_at).getTime() < Date.now() - LATE_DAYS * 86_400_000) {
    return { error: `Excuses have to be in within ${LATE_DAYS} days of the event. Talk to the VP of Chapter Operations.` };
  }
  if (reason.length < 5) return { error: "Say briefly why you can't make it." };

  const existing = check(
    await db().from("excuse_requests").select("id, status").eq("event_id", eventId).eq("member_id", member.id).maybeSingle(),
  ) as { id: string; status: ExcuseStatus } | null;
  if (existing && existing.status !== "pending") {
    return { error: `You already asked for this one and it was ${existing.status === "approved" ? "approved" : "not approved"}.` };
  }
  if (existing) {
    check(await db().from("excuse_requests").update({ reason }).eq("id", existing.id));
  } else {
    const r = await db().from("excuse_requests").insert({ event_id: eventId, member_id: member.id, reason });
    if (r.error) {
      console.error("Excuse request failed:", r.error.message);
      return { error: "That didn't save. Try again." };
    }
  }
  refresh();
  return { ok: existing ? "Updated your request." : "Sent. The E-board will review it." };
}

/** A brother takes back a request that hasn't been reviewed yet. */
export async function withdrawExcuse(form: FormData): Promise<void> {
  const { member } = await requireViewer();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("excuse_requests").delete().eq("id", id).eq("member_id", member.id).eq("status", "pending"));
  refresh();
}

/**
 * E-board approves, denies, or (with "pending") undoes a decision. Approving marks the brother
 * excused for the event; undoing or denying removes an "excused" mark that came from approval.
 */
export async function reviewExcuse(form: FormData): Promise<void> {
  await requireAccess("excuses");
  const id = text(form, "id");
  const status = text(form, "status") as ExcuseStatus;
  if (!isUuid(id) || !["pending", "approved", "denied"].includes(status)) return;
  const req = check(
    await db().from("excuse_requests").select("event_id, member_id").eq("id", id).maybeSingle(),
  ) as { event_id: string; member_id: string } | null;
  if (!req) return;

  check(
    await db()
      .from("excuse_requests")
      .update({ status, reviewed_at: status === "pending" ? null : new Date().toISOString() })
      .eq("id", id),
  );
  const att = db().from("attendance");
  if (status === "approved") {
    check(
      await att.upsert({ event_id: req.event_id, member_id: req.member_id, status: "excused", recorded_at: new Date().toISOString() }),
    );
  } else {
    check(await att.delete().eq("event_id", req.event_id).eq("member_id", req.member_id).eq("status", "excused"));
  }
  refresh(req.event_id);
  if (status !== "pending") {
    const event = await getEvent(req.event_id);
    const name = event?.title ?? "the event";
    const what = event ? `${event.title} (${fmtWhen(event.starts_at)})` : "the event";
    await emailDecision(req.member_id, `excuse:${id}:${status}`, {
      subject: status === "approved" ? `You're excused from ${name}` : `Excuse not approved: ${name}`,
      heading: status === "approved" ? "You're excused" : "Your excuse wasn't approved",
      paragraphs: [
        status === "approved"
          ? `The VP of Chapter Operations excused you from ${what}. It won't count against your attendance.`
          : `The VP of Chapter Operations didn't approve your request to miss ${what}, so attendance still counts. Questions? Reach out to them directly.`,
      ],
      path: "/attendance",
      label: "See your attendance",
    });
  }
}
