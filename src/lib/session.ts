import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "node:crypto";
import { passwordVersion, pinVersion } from "./passwords";
import { getMember, getPinState, type Member } from "./data";
import { accessFor, type Area } from "@/config/access";

const COOKIE = "rt_session";
/** How long a device stays signed in. An officer's E-board unlock lasts exactly as long. */
// About a semester. A lost phone stays signed in until then: resetting that brother's PIN on the roster signs it out.
export const SESSION_DAYS = 90;

/** What the login cookie holds. It is signed, so it can't be edited in the browser. */
export type Session = {
  v: string; // chapter password version
  m: string | null; // chosen member id
  e: number; // E-board unlocked until (ms), 0 = locked. Set to the sign-in's own expiry when unlocked.
  ev: string; // fingerprint of the brother's PIN once typed on this device (resetting the PIN signs out every device)
  exp: number; // cookie expiry (ms)
};

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or too short. Run npm run make-secret.");
  return s;
}

export function sign(text: string): string {
  return createHmac("sha256", secret()).update(text).digest("base64url");
}

function encode(s: Session): string {
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(value: string): Session | null {
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    if (typeof s.exp !== "number" || s.exp < Date.now()) return null;
    if (s.v !== passwordVersion("chapter")) return null; // chapter password changed
    return s;
  } catch {
    return null;
  }
}

export async function readSession(): Promise<Session | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  // decode() checks the expiry against the clock. Tell Next.js this is per-request work so it
  // doesn't try to read the clock while pre-building the page.
  await io();
  return decode(value);
}

export async function writeSession(s: Session): Promise<void> {
  (await cookies()).set(COOKIE, encode(s), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(s.exp),
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export function newSession(): Session {
  return { v: passwordVersion("chapter"), m: null, e: 0, ev: "", exp: Date.now() + SESSION_DAYS * 86_400_000 };
}

/**
 * officer: on the roster as E-board, so they see the E-board tab.
 * eboard: an officer whose officer tools are unlocked on this device (their PIN, not locked by hand).
 */
export type Viewer = { member: Member; officer: boolean; eboard: boolean; can: Record<Area, boolean> };

/**
 * Signed in and picked a name, but the PIN hasn't been checked yet. Only the PIN screen and its
 * actions use this; everything else uses requireViewer.
 */
export const requireChosenMember = cache(async (): Promise<{ session: Session; member: Member }> => {
  const session = await readSession();
  if (!session) redirect("/login");
  if (!session.m) redirect("/login/who");
  const member = await getMember(session.m);
  if (!member || !member.active) redirect("/login/who");
  return { session, member };
});

/** Has this brother typed their current PIN on this device? */
export async function pinTypedHere(session: Session, memberId: string): Promise<boolean> {
  const { pin_hash } = await getPinState(memberId);
  return pin_hash !== null && session.ev !== "" && session.ev === pinVersion(pin_hash);
}

/**
 * The signed-in brother. Sends people to /login if they haven't entered the chapter password,
 * /login/who if they haven't picked their name, or /login/pin if they haven't typed their own PIN
 * on this device (names can be picked by anyone; the PIN proves it's really them). Call it in every
 * page and every action that reads or changes chapter data.
 */
export const requireViewer = cache(async (): Promise<Viewer> => {
  const { session: s, member } = await requireChosenMember();
  if (!(await pinTypedHere(s, member.id))) {
    // Come back to the page they were opening (a QR check-in link, say) once the PIN is in.
    const path = (await headers()).get("x-rt-path") ?? "/";
    redirect(`/login/pin?next=${encodeURIComponent(path)}`);
  }
  const officer = member.is_eboard;
  // "Lock E-board" sets e to 0; typing the PIN again unlocks it.
  const eboard = officer && s.e > Date.now();
  // Officer tools by position (see src/config/access.ts), only while the E-board is unlocked.
  const roles = accessFor(member.position);
  const can = Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, eboard && v])) as Record<Area, boolean>;
  return { member, officer, eboard, can };
});

/** Like requireViewer, but also needs an officer whose E-board tools are unlocked. */
export async function requireEboard(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.eboard) redirect("/eboard");
  return viewer;
}

/** Like requireEboard, but also needs a position that has access to this tool (src/config/access.ts). */
export async function requireAccess(area: Area): Promise<Viewer> {
  const viewer = await requireEboard();
  if (!viewer.can[area]) redirect(`/eboard?denied=${area}`);
  return viewer;
}
