import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeader } from "@/components/ui";
import { requireEboard } from "@/lib/session";
import { getSettings } from "@/lib/data";
import { SettingsForm } from "./SettingsForm";
import { TestEmailButton } from "./TestEmailButton";
import { emailEnabled } from "@/lib/email";

export const metadata: Metadata = { title: "Chapter settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading label="Loading settings…" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireEboard();
  const settings = await getSettings();
  return (
    <>
      <PageHeader eyebrow="E-board" title="Chapter settings" />
      <SettingsForm settings={settings} />
      <section className="card flex max-w-2xl flex-col gap-3">
        <h2 className="section-title">Email</h2>
        {emailEnabled() ? (
          <>
            <p className="text-sm text-muted">
              Email is on. Brothers get an email when they are charged, reminders (dues 3 days before, required events the day before, action items the
              day before), decisions on what they asked for, and a Monday summary. Announcements are emailed when you
              tick the box while posting. Each brother can turn any of these off from their profile or the link in
              every email.
            </p>
            <TestEmailButton />
          </>
        ) : (
          <div className="text-sm text-muted">
            <p className="mb-2">Email is off. To turn it on (whoever runs the site does this once):</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Sign in to the chapter Gmail and turn on 2-Step Verification (Google Account → Security).</li>
              <li>Go to Google Account → Security → App passwords, make one called &quot;Chapter Hub&quot;, and copy the 16 letters.</li>
              <li>
                In Vercel → the project → Settings → Environment Variables, add GMAIL_USER (the Gmail address),
                GMAIL_APP_PASSWORD (the 16 letters) and CRON_SECRET (any long random text).
              </li>
              <li>Redeploy, then come back here and send yourself a test email.</li>
            </ol>
          </div>
        )}
      </section>
    </>
  );
}
