"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkPassword } from "@/lib/passwords";
import { clearSession, newSession, readSession, writeSession } from "@/lib/session";
import { getMember, isUuid } from "@/lib/data";
import { safeNext } from "@/lib/profile";

export type FormState = { error?: string };

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function enterChapterPassword(_prev: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (!checkPassword("chapter", password)) {
    await pause(800); // slows down anyone guessing passwords
    return { error: "That password isn't right. Ask the VP of Chapter Operations if you don't have it." };
  }
  await writeSession(newSession());
  redirect("/login/who");
}

export async function chooseMember(form: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect("/login");
  const id = String(form.get("memberId") ?? "");
  const member = isUuid(id) ? await getMember(id) : null;
  if (!member || !member.active) redirect("/login/who");
  // Picking a new name always re-locks the E-board section.
  await writeSession({ ...session, m: member.id, e: 0, ev: "" });
  const jar = await cookies();
  const next = jar.get("rt_next")?.value ?? "";
  jar.delete("rt_next");
  const target = safeNext(next);
  // Officers type their own PIN next (it unlocks their officer tools); the PIN page then sends
  // them on to the one-time profile screen if needed.
  if (member.is_eboard) redirect(`/login/pin?next=${encodeURIComponent(target)}`);
  // First time in: ask for email, birthday and graduation once, then carry on.
  if (!member.profile_completed_at) redirect(`/welcome?next=${encodeURIComponent(target)}`);
  redirect(target);
}

export async function signOut(): Promise<void> {
  await clearSession();
  redirect("/login");
}
