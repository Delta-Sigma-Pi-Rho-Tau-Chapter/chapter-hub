"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/session";
import { db } from "@/lib/db";
import { getSettings, listMembers } from "@/lib/data";
import { chapterStanding } from "@/lib/standing";

export type RolloverState = { error?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** One row of a saved semester snapshot. */
export type SnapshotRow = {
  name: string;
  position: string | null;
  attendance: { present: number; excused: number; counted: number; rate: number | null };
  hours: number;
  owed_cents: number;
  overdue: number;
  warnings: string[];
};

/**
 * Ends the current semester: saves everyone's standing as a snapshot, then switches Chapter settings
 * to the new semester's name and dates. Dues, attendance and hours records are all kept.
 */
export async function startSemester(_prev: RolloverState, form: FormData): Promise<RolloverState> {
  await requireAccess("standing");
  const name = text(form, "semester_name");
  const start = text(form, "semester_start");
  const end = text(form, "semester_end");
  const hoursDue = text(form, "service_hours_due");
  if (!name) return { error: "Name the new semester, like Fall 2027." };
  if (!isDate(start) || !isDate(end)) return { error: "Pick the new semester's start and end dates." };
  if (end < start) return { error: "The semester ends before it starts." };
  if (hoursDue && !isDate(hoursDue)) return { error: "The hours due date isn't valid." };

  const settings = await getSettings();
  if (settings.semester_start && start <= settings.semester_start) {
    return { error: "The new semester has to start after the current one does." };
  }
  const members = await listMembers();
  const standing = await chapterStanding(
    members.map((m) => m.id),
    settings,
  );
  const rows: SnapshotRow[] = members.map((m) => {
    const s = standing.get(m.id)!;
    return {
      name: m.name,
      position: m.position,
      attendance: s.attendance,
      hours: s.hours.approved,
      owed_cents: s.owedCents,
      overdue: s.overdue.length,
      warnings: s.alerts.filter((a) => a.level === "warning").map((a) => a.text),
    };
  });

  const saved = await db().from("semester_reports").insert({
    semester_name: settings.semester_name,
    starts_on: settings.semester_start,
    ends_on: settings.semester_end,
    // Requirements as they were; the private Google Calendar link is left out.
    settings: { ...settings, google_calendar_url: null },
    standing: rows,
  });
  if (saved.error) {
    console.error("Saving semester snapshot failed:", saved.error.message);
    return { error: "The snapshot couldn't be saved, so nothing changed. Try again." };
  }
  const r = await db()
    .from("chapter_settings")
    .update({
      semester_name: name,
      semester_start: start,
      semester_end: end,
      service_hours_due: hoursDue || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (r.error) {
    console.error("Switching semester failed:", r.error.message);
    return { error: "The snapshot saved, but the new dates didn't. Set them in Chapter settings." };
  }
  revalidatePath("/", "layout");
  redirect("/eboard/semester?started=1");
}
