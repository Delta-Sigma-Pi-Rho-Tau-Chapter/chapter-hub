import { timingSafeEqual } from "node:crypto";
import { runDailyEmails } from "@/lib/notify";
import { syncPledgeClasses } from "@/lib/pledgeClasses";

/** Reminders and the queue can take a while to send through Gmail. */
export const maxDuration = 300;

/**
 * Vercel Cron calls this once a day (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
 * It queues the day's reminders (and the Monday summary) and sends everything waiting.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) {
    return new Response("Not allowed", { status: 401 });
  }
  // Pledge classes from the chapter website first, so today's emails and pages use them.
  const classes = await syncPledgeClasses().catch((e) => ({ ok: false, note: String(e) }));
  const result = await runDailyEmails();
  return Response.json({ classes: classes.note, ...result });
}
