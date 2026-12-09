"use server";

import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db, check } from "@/lib/db";
import { isUuid } from "@/lib/data";
import { emailSettingsKey, EMAIL_PREF } from "@/lib/email";
import { requireViewer } from "@/lib/session";

export type EmailPrefsState = { error?: string; ok?: string };

function keyMatches(memberId: string, key: string): boolean {
  const want = Buffer.from(emailSettingsKey(memberId));
  const got = Buffer.from(key);
  return want.length === got.length && timingSafeEqual(want, got);
}

/**
 * Saves which emails a brother gets. From the link in an email (member id + key, no sign-in
 * needed) or from their profile while signed in.
 */
export async function saveEmailPrefs(_prev: EmailPrefsState, form: FormData): Promise<EmailPrefsState> {
  const m = String(form.get("m") ?? "");
  const k = String(form.get("k") ?? "");
  let memberId: string;
  if (m || k) {
    if (!isUuid(m) || !keyMatches(m, k)) return { error: "This link doesn't work anymore. Change your email settings on your profile instead." };
    memberId = m;
  } else {
    memberId = (await requireViewer()).member.id;
  }
  const row = Object.fromEntries(Object.values(EMAIL_PREF).map((col) => [col, form.get(col) === "on"]));
  check(await db().from("members").update(row).eq("id", memberId));
  revalidatePath("/profile");
  const anyOn = Object.values(row).some(Boolean);
  return { ok: anyOn ? "Saved." : "Saved. You won't get any emails from the hub." };
}
