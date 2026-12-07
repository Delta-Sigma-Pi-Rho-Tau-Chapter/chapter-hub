import "server-only";
import { createHash, scryptSync, timingSafeEqual } from "node:crypto";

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
