"use server";

import { redirect } from "next/navigation";
import { requireAccess, requireViewer } from "@/lib/session";
import { currentCheckinCode, isValidCheckinCode } from "@/lib/checkin";
import { db, check } from "@/lib/db";
import { getEvent, isUuid } from "@/lib/data";

/** For the E-board's QR screen: the current code and how many brothers are checked in. */
export async function liveCheckin(eventId: string): Promise<{ code: string; present: number }> {
  await requireAccess("attendance");
  if (!isUuid(eventId)) throw new Error("Unknown event.");
  const r = await db()
    .from("attendance")
    .select("member_id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("status", "present");
  if (r.error) throw new Error(r.error.message);
  return { code: currentCheckinCode(eventId), present: r.count ?? 0 };
}

export async function checkIn(form: FormData): Promise<void> {
  const { member } = await requireViewer();
  const eventId = String(form.get("event_id") ?? "");
  const code = String(form.get("code") ?? "");
  const event = await getEvent(eventId);
  if (!event) redirect("/attendance");
  if (!isValidCheckinCode(eventId, code)) redirect(`/checkin/${eventId}?expired=1`);
  check(
    await db()
      .from("attendance")
      .upsert({ event_id: eventId, member_id: member.id, status: "present", recorded_at: new Date().toISOString() }),
  );
  redirect(`/checkin/${eventId}?done=1`);
}
