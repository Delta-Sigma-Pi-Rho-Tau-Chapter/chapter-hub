// Sets the chapter or E-board password.
// Run:  npm run hash-password
// It scrambles the password and saves the scrambled version into .env.local.
// The password itself is never saved anywhere and isn't shown while you type.
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

function ask(question, { hidden = false } = {}) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) {
    // Show the question, then hide everything typed after it.
    rl._writeToOutput = (s) => {
      if (s.includes(question)) process.stdout.write(question);
      else if (s.includes("\n") || s.includes("\r")) process.stdout.write("\n");
    };
  }
  return rl.question(question).finally(() => rl.close());
}

const which = (await ask("Which password are you setting? Type chapter or eboard: ")).trim().toLowerCase();
if (which !== "chapter" && which !== "eboard") {
  console.error("Please type chapter or eboard.");
  process.exit(1);
}
const first = await ask("Type the new password (hidden, at least 8 characters): ", { hidden: true });
if (first.length < 8) {
  console.error("That password is too short. Use at least 8 characters.");
  process.exit(1);
}
const again = await ask("Type it again to confirm: ", { hidden: true });
if (again !== first) {
  console.error("The two passwords didn't match. Nothing was saved. Run it again.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(first, salt, 64);
const name = which === "chapter" ? "CHAPTER_PASSWORD_HASH" : "EBOARD_PASSWORD_HASH";
// ":" separators, not "$": Next.js treats "$" in .env files as a variable reference.
const line = `${name}=scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;

const file = ".env.local";
let text = existsSync(file) ? readFileSync(file, "utf8") : "";
const pattern = new RegExp(`^${name}=.*$`, "m");
text = pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`;
writeFileSync(file, text);

console.log(`\nSaved the ${which} password to .env.local.`);
console.log("For the live site, copy this line into Vercel's Environment Variables:");
console.log(line);
