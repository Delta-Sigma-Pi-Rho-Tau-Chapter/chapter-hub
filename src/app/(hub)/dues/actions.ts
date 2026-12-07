"use server";

import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isUuid } from "@/lib/data";

/** A brother says "I paid" (or takes it back). The VP of Finance still confirms it on the ledger. */
export async function claimPaid(form: FormData): Promise<void> {
  const { member } = await requireViewer();
  const id = String(form.get("id") ?? "");
  if (!isUuid(id)) return;
  const claim = form.get("undo") === "1" ? null : new Date().toISOString();
  check(
    await db()
      .from("member_charges")
      .update({ claimed_at: claim })
      .eq("id", id)
      .eq("member_id", member.id)
      .eq("paid", false),
  );
  revalidatePath("/dues");
  revalidatePath("/eboard/dues");
  revalidatePath("/");
}
