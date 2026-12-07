"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkPassword, checkPin, hashPin, pinProblem, pinVersion } from "@/lib/passwords";
import { readSession, requireViewer, writeSession } from "@/lib/session";
import { getPinState } from "@/lib/data";
import { db, check } from "@/lib/db";
import { safeNext } from "@/lib/profile";

export type PinFormState = { error?: string };

const MAX_TRIES = 5;
const LOCK_MINUTES = 15;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** Where to go once the PIN step is done: the one-time profile screen first, if it's still needed. */
async function finish(next: string): Promise<never> {
  const { member } = await requireViewer();
  revalidatePath("/", "layout");
  if (!member.profile_completed_at) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  redirect(next);
}

async function unlockSession(pinHash: string) {
  const session = await readSession();
  if (!session) redirect("/login");
  // Unlocked for as long as this device stays signed in.
  await writeSession({ ...session, e: session.exp, ev: pinVersion(pinHash) });
}

/** First time: the officer proves they're E-board with the shared E-board password, then picks their own PIN. */
export async function createPin(_prev: PinFormState, form: FormData): Promise<PinFormState> {
  const { member, officer } = await requireViewer();
  if (!officer) return { error: "Only brothers marked as E-board on the roster have a PIN." };
  const state = await getPinState(member.id);
  if (state.pin_hash) return { error: "You already have a PIN. Enter it instead." };
  if (!checkPassword("eboard", text(form, "password"))) {
    await pause(800);
    return { error: "That isn't the E-board password. Ask the President for it." };
  }
  const pin = text(form, "pin");
  const problem = pinProblem(pin);
  if (problem) return { error: problem };
  if (pin !== text(form, "pin_again")) return { error: "The two PINs don't match." };

  const pinHash = hashPin(pin);
  check(await db().from("members").update({ pin_hash: pinHash, pin_failed: 0, pin_locked_until: null }).eq("id", member.id));
  await unlockSession(pinHash);
  return finish(safeNext(text(form, "next")));
}

/** Every new device: the officer types their PIN. Five wrong tries locks it for 15 minutes. */
export async function enterPin(_prev: PinFormState, form: FormData): Promise<PinFormState> {
  const { member, officer } = await requireViewer();
  if (!officer) return { error: "Only brothers marked as E-board on the roster have a PIN." };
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
        ? `Too many wrong tries. Your PIN is locked for ${LOCK_MINUTES} minutes.`
        : `That PIN isn't right. ${MAX_TRIES - failed} ${MAX_TRIES - failed === 1 ? "try" : "tries"} left.`,
    };
  }
  if (state.pin_failed || state.pin_locked_until) {
    check(await db().from("members").update({ pin_failed: 0, pin_locked_until: null }).eq("id", member.id));
  }
  await unlockSession(state.pin_hash);
  return finish(safeNext(text(form, "next")));
}

/** "Skip for now": carry on as a regular brother on this device. */
export async function skipPin(form: FormData): Promise<void> {
  await finish(safeNext(text(form, "next")));
}
