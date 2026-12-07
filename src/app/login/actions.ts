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
  // Picking a name never signs you in by itself: the PIN step comes next.
  await writeSession({ ...session, m: member.id, e: 0, ev: "" });
  const jar = await cookies();
  const next = jar.get("rt_next")?.value ?? "";
  jar.delete("rt_next");
  // Next, everyone types their own PIN (or makes one the first time). The PIN page then sends
  // them on to the one-time profile screen if needed.
  redirect(`/login/pin?next=${encodeURIComponent(safeNext(next))}`);
}

export async function signOut(): Promise<void> {
  await clearSession();
  redirect("/login");
}
