import "server-only";
import { after } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import { db, check } from "./db";
import { sign } from "./session";

/**
 * Email from the hub, sent through the chapter's Gmail account.
 *
 * Setup (Vercel → Settings → Environment Variables), then redeploy:
 *   GMAIL_USER          the chapter Gmail address, e.g. dsprhotau@gmail.com
 *   GMAIL_APP_PASSWORD  a Google "app password" for that account (not its normal password)
 *   CRON_SECRET         any long random text (npm run make-secret); lets Vercel run the daily reminders
 * Without GMAIL_USER and GMAIL_APP_PASSWORD nothing is queued or sent and the site works as before.
 *
 * How it works: every email is written to the email_outbox table first, then sent. If sending
 * fails or the server stops partway, the daily job sends what's left. Each email has a `key`
 * (like "dues:<id>:3d") so the same reminder never goes out twice.
 */

export type EmailKind = "announcements" | "reminders" | "decisions" | "digest" | "test";
export const EMAIL_PREF: Record<Exclude<EmailKind, "test">, string> = {
  announcements: "email_announcements",
  reminders: "email_reminders",
  decisions: "email_decisions",
  digest: "email_digest",
};
export const EMAIL_KIND_LABEL: Record<Exclude<EmailKind, "test">, string> = {
  announcements: "Announcements and newsletters",
  reminders: "Dues and reminders (new charges, dues due, required events, action items)",
  decisions: "Decisions on your excuses, hours and reimbursements",
  digest: "Weekly summary on Mondays",
};

export function emailEnabled(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export function siteUrl(): string {
  return (process.env.SITE_URL ?? "https://rhotau-hub.vercel.app").replace(/\/$/, "");
}

/** The key in a brother's "manage email" link, so it works without signing in. */
export function emailSettingsKey(memberId: string): string {
  return sign(`email-settings:${memberId}`).slice(0, 32);
}

export function emailSettingsUrl(memberId: string): string {
  return `${siteUrl()}/email-settings?m=${memberId}&k=${emailSettingsKey(memberId)}`;
}

// ---------- Writing an email ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type EmailContent = {
  subject: string;
  /** Big line at the top. */
  heading: string;
  /** Paragraphs. Plain text; line breaks are kept. */
  paragraphs: string[];
  /** Optional list of short lines (events, charges…). */
  items?: { title: string; detail?: string }[];
  button?: { label: string; path: string };
};

function render(c: EmailContent, memberId: string, kind: EmailKind): { html: string; text: string } {
  const manage = emailSettingsUrl(memberId);
  const why =
    kind === "test"
      ? "This is a test email from the Rho Tau Chapter Hub."
      : `You're getting this because "${EMAIL_KIND_LABEL[kind]}" is on in your hub email settings.`;
  const para = (p: string) =>
    `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#1e1530">${esc(p).replace(/\n/g, "<br>")}</p>`;
  const items = c.items?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 16px;border-top:1px solid #e4ddee">${c.items
        .map(
          (i) =>
            `<tr><td style="padding:10px 0;border-bottom:1px solid #e4ddee;font-size:15px;color:#1e1530"><strong>${esc(i.title)}</strong>${
              i.detail ? `<br><span style="color:#5a5068;font-size:14px">${esc(i.detail)}</span>` : ""
            }</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const button = c.button
    ? `<p style="margin:8px 0 20px"><a href="${esc(siteUrl() + c.button.path)}" style="display:inline-block;background:#330066;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:8px">${esc(c.button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f6f4f9;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f6f4f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #e4ddee;border-radius:12px">
<tr><td style="background:#330066;border-radius:12px 12px 0 0;padding:16px 24px;border-bottom:3px solid #f7b910;color:#ffffff;font-weight:700;font-size:16px">Rho Tau Chapter Hub</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;color:#330066">${esc(c.heading)}</h1>
${c.paragraphs.map(para).join("\n")}
${items}
${button}
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #e4ddee;font-size:12px;line-height:1.5;color:#5a5068">${esc(why)} <a href="${esc(manage)}" style="color:#0038a8">Change what you get by email</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    c.heading,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    ...(c.items ?? []).map((i) => `- ${i.title}${i.detail ? ` (${i.detail})` : ""}`),
    ...(c.items?.length ? [""] : []),
    ...(c.button ? [`${c.button.label}: ${siteUrl()}${c.button.path}`, ""] : []),
    "--",
    why,
    `Change what you get by email: ${manage}`,
  ].join("\n");
  return { html, text };
}

// ---------- Queueing ----------

export type Recipient = { id: string; name: string; email: string | null };

/**
 * Queues one email per recipient. `key` must be unique per email (recipient included): queueing
 * the same key again does nothing, so reminders are safe to re-run. Brothers with no email, or
 * with this kind turned off, are skipped. Returns how many were queued.
 */
export async function queueEmails(
  kind: EmailKind,
  recipients: Recipient[],
  content: (r: Recipient) => EmailContent,
  key: (r: Recipient) => string,
): Promise<number> {
  if (!emailEnabled()) return 0;
  const withEmail = recipients.filter((r) => r.email && /.+@.+\..+/.test(r.email));
  if (!withEmail.length) return 0;
  let allowed = withEmail;
  if (kind !== "test") {
    const col = EMAIL_PREF[kind];
    const r = await db().from("members").select(`id, ${col}`).in("id", withEmail.map((m) => m.id));
    const on = new Set((check(r) as unknown as Record<string, unknown>[]).filter((m) => m[col] !== false).map((m) => m.id as string));
    allowed = withEmail.filter((m) => on.has(m.id));
  }
  if (!allowed.length) return 0;
  const rows = allowed.map((m) => {
    const c = content(m);
    const { html, text } = render(c, m.id, kind);
    return { key: key(m), member_id: m.id, to_email: m.email!, subject: c.subject, html, text_body: text };
  });
  const r = await db().from("email_outbox").upsert(rows, { onConflict: "key", ignoreDuplicates: true }).select("id");
  return (check(r) as { id: string }[]).length;
}

// ---------- Sending ----------

let transport: Transporter | null = null;
function mailer(): Transporter {
  transport ??= nodemailer.createTransport({
    service: "gmail",
    pool: true,
    maxConnections: 3,
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  return transport;
}

/** Emails older than this are dropped instead of sent (a reminder from last week is just noise). */
const STALE_MS = 3 * 86_400_000;
/** If a sender stopped partway, its claimed emails are retried after this long. */
const CLAIM_MS = 10 * 60_000;

/**
 * Sends queued emails, up to `limit`. Safe to run from several places at once: each email is
 * claimed before it's sent, so only one sender sends it.
 */
export async function sendQueuedEmails(limit = 150): Promise<{ sent: number; failed: number }> {
  if (!emailEnabled()) return { sent: 0, failed: 0 };
  const now = Date.now();
  // Drop old ones that never went out.
  await db()
    .from("email_outbox")
    .update({ sent_at: new Date().toISOString(), last_error: "Too old, not sent" })
    .is("sent_at", null)
    .lt("created_at", new Date(now - STALE_MS).toISOString());

  const r = await db()
    .from("email_outbox")
    .select("id, member_id, to_email, subject, html, text_body, attempts")
    .is("sent_at", null)
    .lt("attempts", 5)
    .order("created_at")
    .limit(limit);
  const queue = check(r) as { id: string; member_id: string | null; to_email: string; subject: string; html: string; text_body: string; attempts: number }[];

  let sent = 0;
  let failed = 0;
  const cutoff = new Date(now - CLAIM_MS).toISOString();
  for (const m of queue) {
    // Claim it (only if nobody else has in the last few minutes).
    const claim = await db()
      .from("email_outbox")
      .update({ claimed_at: new Date().toISOString() })
      .eq("id", m.id)
      .is("sent_at", null)
      .or(`claimed_at.is.null,claimed_at.lt.${cutoff}`)
      .select("id");
    if (!(check(claim) as unknown[]).length) continue;
    try {
      await mailer().sendMail({
        from: { name: "Rho Tau Chapter Hub", address: process.env.GMAIL_USER! },
        to: m.to_email,
        subject: m.subject,
        html: m.html,
        text: m.text_body,
        ...(m.member_id ? { headers: { "List-Unsubscribe": `<${emailSettingsUrl(m.member_id)}>` } } : {}),
      });
      await db().from("email_outbox").update({ sent_at: new Date().toISOString(), last_error: null }).eq("id", m.id);
      sent++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("Email send failed:", msg);
      await db()
        .from("email_outbox")
        .update({ attempts: m.attempts + 1, last_error: msg.slice(0, 500), claimed_at: null })
        .eq("id", m.id);
      failed++;
      // Wrong password or Gmail's daily limit: stop now rather than fail every email.
      if (/Invalid login|Username and Password not accepted|Daily user sending limit/i.test(msg)) break;
    }
  }
  return { sent, failed };
}

/** Sends the queue right after the current page or action responds, so nobody waits on Gmail. */
export function sendSoon(): void {
  if (emailEnabled()) after(() => sendQueuedEmails().then(() => undefined));
}
