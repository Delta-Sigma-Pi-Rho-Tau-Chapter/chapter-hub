// Prints a random SESSION_SECRET. Run: npm run make-secret
import { randomBytes } from "node:crypto";
console.log(`SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
