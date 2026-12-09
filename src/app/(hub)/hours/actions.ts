"use server";

import { revalidatePath } from "next/cache";
import { requireAccess, requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { getSettings, isUuid, type HoursStatus } from "@/lib/data";
import { emailDecision } from "@/lib/notify";
import { dayKey } from "@/lib/time";

export type HoursFormState = { error?: string; ok?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function refresh() {
  revalidatePath("/hours");
  revalidatePath("/eboard/hours");
  revalidatePath("/eboard/standing");
  revalidatePath("/");
}

/**
 * Logs volunteer hours. Brothers log their own; with a member_id, an unlocked E-board member
 * logs them for someone else and they count straight away.
 */
export async function logHours(_prev: HoursFormState, form: FormData): Promise<HoursFormState> {
  const viewer = await requireViewer();
  const forId = text(form, "member_id");
  if (forId && (!viewer.can.hours || !isUuid(forId))) return { error: "Only the President, SVP and VP of Community Service can log hours for someone else." };

  const servedOn = text(form, "served_on");
  const hours = Number(text(form, "hours"));
  const organization = text(form, "organization");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(servedOn)) return { error: "Pick the date you volunteered." };
  if (servedOn > dayKey(new Date())) return { error: "That date is in the future." };
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) return { error: "Hours must be between 0.5 and 24." };
  if (!organization) return { error: "Say where you volunteered." };

  const settings = await getSettings();
  const status: HoursStatus = forId || !settings.hours_need_approval ? "approved" : "pending";
  const r = await db()
    .from("volunteer_hours")
    .insert({
      member_id: forId || viewer.member.id,
      served_on: servedOn,
      hours: Math.round(hours * 10) / 10,
      organization,
      description: text(form, "description") || null,
      status,
      reviewed_at: status === "approved" ? new Date().toISOString() : null,
    });
  if (r.error) {
    console.error("Logging hours failed:", r.error.message);
    return { error: "Your hours couldn't be saved. Try again, or tell whoever runs the site." };
  }
  refresh();
  return { ok: status === "pending" ? "Logged! The E-board will approve it soon." : "Logged and counted." };
}

/** Brothers can remove their own hours while they're still waiting for approval. E-board can remove any. */
export async function deleteHours(form: FormData): Promise<void> {
  const viewer = await requireViewer();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  let q = db().from("volunteer_hours").delete().eq("id", id);
  if (!viewer.can.hours) q = q.eq("member_id", viewer.member.id).eq("status", "pending");
  check(await q);
  refresh();
}

export async function reviewHours(form: FormData): Promise<void> {
  await requireAccess("hours");
  const id = text(form, "id");
  const status = text(form, "status") as HoursStatus;
  if (!isUuid(id) || !["pending", "approved", "rejected"].includes(status)) return;
  const entry = check(
    await db()
      .from("volunteer_hours")
      .update({ status, reviewed_at: status === "pending" ? null : new Date().toISOString() })
      .eq("id", id)
      .select("member_id, hours, organization")
      .maybeSingle(),
  ) as { member_id: string; hours: number; organization: string } | null;
  refresh();
  if (entry && status !== "pending") {
    const n = Number(entry.hours);
    const what = `${n} ${n === 1 ? "hour" : "hours"} with ${entry.organization}`;
    await emailDecision(entry.member_id, `hours:${id}:${status}`, {
      subject: status === "approved" ? `Volunteer hours approved: ${what}` : `Volunteer hours not approved: ${what}`,
      heading: status === "approved" ? "Your hours count" : "Your hours weren't approved",
      paragraphs: [
        status === "approved"
          ? `The VP of Community Service approved ${what}. They now count toward your requirement.`
          : `The VP of Community Service didn't approve ${what}. Questions? Reach out to them directly.`,
      ],
      path: "/hours",
      label: "See your hours",
    });
  }
}
