"use server";

import { revalidatePath } from "next/cache";
import { requireEboard } from "@/lib/session";
import { db } from "@/lib/db";
import { normalizeCalendarUrl } from "@/lib/gcal";
import { emailTest } from "@/lib/notify";
import { cleanZelleTo } from "@/lib/payment";

export type SettingsState = { error?: string; saved?: boolean };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export async function saveSettings(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  await requireEboard();
  const start = text(form, "semester_start");
  const end = text(form, "semester_end");
  const hoursDue = text(form, "service_hours_due");
  const pct = Number(text(form, "attendance_min_pct"));
  const hours = Number(text(form, "service_hours_required"));
  const venmo = text(form, "venmo_handle").replace(/^@/, "");

  for (const d of [start, end, hoursDue]) if (d && !isDate(d)) return { error: "One of the dates isn't valid." };
  if (start && end && end < start) return { error: "The semester ends before it starts." };
  if (!Number.isInteger(pct) || pct < 0 || pct > 100) return { error: "Attendance requirement must be 0–100%." };
  if (!Number.isFinite(hours) || hours < 0 || hours > 500) return { error: "Volunteer hours must be a number from 0 to 500." };
  if (venmo && !/^[A-Za-z0-9_-]{2,40}$/.test(venmo)) return { error: "Enter the Venmo username, like dsprhotau, or leave it empty." };
  const zelleTo = cleanZelleTo(text(form, "zelle_to"));
  const zelleName = text(form, "zelle_name").slice(0, 80);
  if (zelleTo === null) return { error: "Enter the Zelle email or 10-digit phone number, or leave it empty." };
  if (zelleTo && !zelleName) return { error: "Add the name brothers will see in their bank app for Zelle." };
  if (!zelleTo && !venmo) return { error: "Fill in Zelle or Venmo so brothers know how to pay." };
  const gcalRaw = text(form, "google_calendar_url");
  const gcal = gcalRaw ? normalizeCalendarUrl(gcalRaw) : null;
  if (gcalRaw && !gcal) {
    return { error: "That calendar link doesn't look right. Use the \"Secret address in iCal format\" from Google Calendar's settings." };
  }

  const r = await db()
    .from("chapter_settings")
    .upsert({
      id: 1,
      semester_name: text(form, "semester_name") || "This semester",
      semester_start: start || null,
      semester_end: end || null,
      attendance_min_pct: pct,
      service_hours_required: Math.round(hours * 10) / 10,
      service_hours_due: hoursDue || null,
      hours_need_approval: form.get("hours_need_approval") === "on",
      zelle_to: zelleTo,
      zelle_name: zelleTo ? zelleName : "",
      venmo_handle: venmo,
      google_calendar_url: gcal,
      updated_at: new Date().toISOString(),
    });
  if (r.error) {
    console.error("Saving settings failed:", r.error.message);
    return { error: "Settings couldn't be saved. Try again, or tell whoever runs the site." };
  }
  revalidatePath("/", "layout");
  return { saved: true };
}

export type TestEmailState = { ok?: boolean; message?: string };

/** Sends a test email to the signed-in officer. */
export async function sendTestEmail(): Promise<TestEmailState> {
  const { member } = await requireEboard();
  return emailTest(member.id);
}
