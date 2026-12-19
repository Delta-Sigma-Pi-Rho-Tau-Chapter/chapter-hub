"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAccess, requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { getReimbursement, isUuid, type ReimbursementStatus } from "@/lib/data";
import { dayKey, fmtMoney } from "@/lib/time";
import { emailDecision } from "@/lib/notify";

export type ReimbursementState = { error?: string; ok?: string };

const BUCKET = "receipts";
const MAX_BYTES = 3.5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function refresh() {
  revalidatePath("/reimbursements");
  revalidatePath("/eboard/reimbursements");
  revalidatePath("/");
}

/** A brother asks to be paid back for something they bought for the chapter. */
export async function requestReimbursement(_prev: ReimbursementState, form: FormData): Promise<ReimbursementState> {
  const { member } = await requireViewer();
  const cents = Math.round(Number(text(form, "amount").replace(/[$,]/g, "")) * 100);
  const description = text(form, "description").slice(0, 500);
  const spentOn = text(form, "spent_on");
  const receipt = form.get("receipt");
  if (!Number.isFinite(cents) || cents <= 0 || cents > 500_000) return { error: "Enter the amount, like 24.99." };
  if (!description) return { error: "Say what you bought and what it was for." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn) || spentOn > dayKey(new Date())) return { error: "Pick the date you bought it." };
  if (!(receipt instanceof File) || receipt.size === 0) return { error: "Add a photo of the receipt." };
  const ext = TYPES[receipt.type];
  if (!ext) return { error: "The receipt has to be a photo or a PDF." };
  if (receipt.size > MAX_BYTES) return { error: "That file is too big. Take a photo of the receipt instead." };

  const path = `${member.id}/${randomUUID()}.${ext}`;
  const up = await db().storage.from(BUCKET).upload(path, receipt, { contentType: receipt.type });
  if (up.error) {
    console.error("Receipt upload failed:", up.error.message);
    return { error: "The receipt didn't upload. Try again." };
  }
  const r = await db()
    .from("reimbursements")
    .insert({ member_id: member.id, amount_cents: cents, description, spent_on: spentOn, receipt_path: path });
  if (r.error) {
    await db().storage.from(BUCKET).remove([path]);
    console.error("Reimbursement request failed:", r.error.message);
    return { error: "That didn't save. Try again." };
  }
  refresh();
  return { ok: "Sent to the VP of Finance." };
}

/** Take back a request that hasn't been looked at yet. */
export async function withdrawReimbursement(form: FormData): Promise<void> {
  const { member } = await requireViewer();
  const item = await getReimbursement(text(form, "id"));
  if (!item || item.member_id !== member.id || item.status !== "pending") return;
  check(await db().from("reimbursements").delete().eq("id", item.id));
  if (item.receipt_path) await db().storage.from(BUCKET).remove([item.receipt_path]);
  refresh();
}

/** VP of Finance: approve, deny (with a note), mark paid, or undo back to pending. */
export async function reviewReimbursement(form: FormData): Promise<void> {
  await requireAccess("dues");
  const id = text(form, "id");
  const status = text(form, "status") as ReimbursementStatus;
  if (!isUuid(id) || !["pending", "approved", "paid", "denied"].includes(status)) return;
  const note = text(form, "note").slice(0, 300);
  const item = check(
    await db()
      .from("reimbursements")
      .update({
        status,
        reviewed_at: status === "pending" ? null : new Date().toISOString(),
        ...(form.has("note") ? { review_note: note || null } : {}),
      })
      .eq("id", id)
      .select("member_id, amount_cents, description, review_note")
      .maybeSingle(),
  ) as { member_id: string; amount_cents: number; description: string; review_note: string | null } | null;
  refresh();
  if (item && status !== "pending") {
    const money = fmtMoney(item.amount_cents);
    const what = `${money} for ${item.description}`;
    const lines = {
      approved: { subject: `Reimbursement approved: ${money}`, heading: "Approved, payment coming", body: `The VP of Finance approved ${what}. You'll get paid back soon, on Zelle or Venmo.` },
      paid: { subject: `You've been paid back ${money}`, heading: "You've been paid back", body: `The VP of Finance marked ${what} as paid. Check your Zelle or Venmo.` },
      denied: { subject: `Reimbursement not approved: ${money}`, heading: "Your reimbursement wasn't approved", body: `The VP of Finance didn't approve ${what}. Questions? Reach out to them directly.` },
    }[status];
    await emailDecision(item.member_id, `reimbursement:${id}:${status}`, {
      subject: lines.subject,
      heading: lines.heading,
      paragraphs: [lines.body, ...(item.review_note ? [`Note from the VP of Finance: ${item.review_note}`] : [])],
      path: "/reimbursements",
      label: "See your requests",
    });
  }
}
