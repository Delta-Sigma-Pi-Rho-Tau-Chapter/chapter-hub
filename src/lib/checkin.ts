import "server-only";
import { sign } from "./session";

// Check-in codes change every minute, and the previous minute's code still works, so a
// QR photo texted to someone who isn't at the event stops working within two minutes.
const WINDOW_MS = 60_000;

function codeFor(eventId: string, window: number): string {
  return sign(`checkin:${eventId}:${window}`).slice(0, 12);
}

export function currentCheckinCode(eventId: string): string {
  return codeFor(eventId, Math.floor(Date.now() / WINDOW_MS));
}

export function isValidCheckinCode(eventId: string, code: string): boolean {
  const w = Math.floor(Date.now() / WINDOW_MS);
  return code === codeFor(eventId, w) || code === codeFor(eventId, w - 1);
}
