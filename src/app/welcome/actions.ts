"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/session";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/profile";
import { dayKey } from "@/lib/time";

export type ProfileState = { error?: string; saved?: boolean };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** Saves a brother's own email, birthday and graduation date. Used by /welcome and /profile. */
export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const { member } = await requireViewer();
  const email = text(form, "email").toLowerCase();
  const birthday = text(form, "birthday");
  const gradMonth = text(form, "grad_month");
  const gradYear = text(form, "grad_year");
  const today = dayKey(new Date());
  const thisYear = Number(today.slice(0, 4));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return { error: "Enter a real email address." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || birthday < "1950-01-01" || birthday > `${thisYear - 14}${today.slice(4)}`) {
    return { error: "Enter your birthday." };
  }
  const m = Number(gradMonth);
  const y = Number(gradYear);
  if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < thisYear - 2 || y > thisYear + 8) {
    return { error: "Pick the month and year you expect to graduate." };
  }

  const r = await db()
    .from("members")
    .update({
      email,
      birthday,
      graduation: `${y}-${String(m).padStart(2, "0")}-01`,
      profile_completed_at: member.profile_completed_at ?? new Date().toISOString(),
    })
    .eq("id", member.id);
  if (r.error) {
    console.error("Saving profile failed:", r.error.message);
    return { error: "That didn't save. Try again." };
  }
  revalidatePath("/", "layout");
  if (form.get("next") !== null) redirect(safeNext(text(form, "next")));
  return { saved: true };
}
