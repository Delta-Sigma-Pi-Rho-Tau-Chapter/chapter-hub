"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkPassword, checkPin, hashPin, pinProblem, pinVersion } from "@/lib/passwords";
import { requireChosenMember, writeSession, type Session } from "@/lib/session";
import { getPinState, type Member } from "@/lib/data";
import { db, check } from "@/lib/db";
import { safeNext } from "@/lib/profile";

export type PinFormState = { error?: string };

const MAX_TRIES = 5;
const LOCK_MINUTES = 15;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** PIN accepted: remember it on this device (and unlock officer tools), then carry on. */
async function signIn(session: Session, member: Member, pinHash: string, next: string): Promise<never> {
  // Lasts as long as this device stays signed in (90 days, or until Sign out).
  await writeSession({ ...session, ev: pinVersion(pinHash), e: member.is_eboard ? session.exp : 0 });
  revalidatePath("/", "layout");
  // The one-time profile screen comes next if it's still needed.
  if (!member.profile_completed_at) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  redirect(next);
}

/**
 * First sign-in: the brother picks their own PIN. Officers also type the shared E-board password,
 * since their PIN unlocks officer tools and anyone could have picked their name.
 */
export async function createPin(_prev: PinFormState, form: FormData): Promise<PinFormState> {
  const { session, member } = await requireChosenMember();
  const state = await getPinState(member.id);
  if (state.pin_hash) return { error: "You already have a PIN. Enter it instead." };
  if (member.is_eboard && !checkPassword("eboard", text(form, "password"))) {
    await pause(800);
    return { error: "That isn't the E-board password. Ask the President for it." };
  }
  const pin = text(form, "pin");
  const problem = pinProblem(pin);
  if (problem) return { error: problem };
  if (pin !== text(form, "pin_again")) return { error: "The two PINs don't match." };

  const pinHash = hashPin(pin);
  // Only set it if nobody else set one a moment ago.
  const r = await db()
    .from("members")
    .update({ pin_hash: pinHash, pin_failed: 0, pin_locked_until: null })
    .eq("id", member.id)
    .is("pin_hash", null)
    .select("id");
  if ((check(r) as unknown[]).length === 0) return { error: "A PIN was just set for this name. Enter it instead." };
  return signIn(session, member, pinHash, safeNext(text(form, "next")));
}

/** Every new device: type your PIN. Five wrong tries locks it for 15 minutes. */
export async function enterPin(_prev: PinFormState, form: FormData): Promise<PinFormState> {
  const { session, member } = await requireChosenMember();
  const state = await getPinState(member.id);
  if (!state.pin_hash) return { error: "You haven't made a PIN yet." };
  if (state.pin_locked_until && new Date(state.pin_locked_until).getTime() > Date.now()) {
    return { error: `Too many wrong tries. Wait ${LOCK_MINUTES} minutes, or ask the President or SVP to reset your PIN.` };
  }

  if (!checkPin(state.pin_hash, text(form, "pin"))) {
    await pause(800);
    const failed = state.pin_failed + 1;
    const locked = failed >= MAX_TRIES;
    check(
      await db()
        .from("members")
        .update({
          pin_failed: locked ? 0 : failed,
          pin_locked_until: locked ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null,
        })
        .eq("id", member.id),
    );
    return {
      error: locked
        ? `Too many wrong tries. This PIN is locked for ${LOCK_MINUTES} minutes.`
        : `That PIN isn't right. ${MAX_TRIES - failed} ${MAX_TRIES - failed === 1 ? "try" : "tries"} left.`,
    };
  }
  if (state.pin_failed || state.pin_locked_until) {
    check(await db().from("members").update({ pin_failed: 0, pin_locked_until: null }).eq("id", member.id));
  }
  return signIn(session, member, state.pin_hash, safeNext(text(form, "next")));
}
