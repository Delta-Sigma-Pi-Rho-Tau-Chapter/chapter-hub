import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

type Which = "chapter" | "eboard";

function storedHash(which: Which): string {
  const value = which === "chapter" ? process.env.CHAPTER_PASSWORD_HASH : process.env.EBOARD_PASSWORD_HASH;
  // Format: scrypt:<salt hex>:<hash hex>. (Not "$": Next.js reads "$" in .env files as a variable.)
  if (!value || !value.startsWith("scrypt:")) {
    throw new Error(
      `${which === "chapter" ? "CHAPTER" : "EBOARD"}_PASSWORD_HASH is missing. Run npm run hash-password (see SETUP.md).`,
    );
  }
  return value;
}

/** Checks a typed password against the scrambled one in the environment. */
export function checkPassword(which: Which, input: string): boolean {
  const [, saltHex, hashHex] = storedHash(which).split(":");
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(input, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

/**
 * A short fingerprint of the current password. It is saved in each login cookie, so changing
 * a password signs everyone out of what it protects.
 */
export function passwordVersion(which: Which): string {
  return createHash("sha256").update(storedHash(which)).digest("base64url").slice(0, 12);
}

// ---------- Officer PINs ----------
// Each officer picks their own PIN. Only a scrambled copy is stored (members.pin_hash).

export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

export function checkPin(stored: string, pin: string): boolean {
  const [kind, saltHex, hashHex] = stored.split(":");
  if (kind !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  return timingSafeEqual(scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length), expected);
}

/** Saved in the login cookie at unlock. Resetting or changing a PIN changes it, which locks every device. */
export function pinVersion(stored: string | null): string {
  return stored ? createHash("sha256").update(stored).digest("base64url").slice(0, 12) : "";
}

/** 4 to 8 digits, and not something everyone guesses first. */
export function pinProblem(pin: string): string | null {
  if (!/^\d{4,8}$/.test(pin)) return "Your PIN has to be 4 to 8 numbers.";
  if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
    return "That PIN is too easy to guess. Pick something less obvious.";
  }
  return null;
}
