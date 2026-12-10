import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailPrefsForm } from "@/components/EmailPrefsForm";
import { ProfileForm } from "@/components/ProfileForm";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { getEmailPrefs } from "@/lib/data";
import { EMAIL_KIND_LABEL, EMAIL_PREF, emailEnabled } from "@/lib/email";
import { dayKey } from "@/lib/time";

export const metadata: Metadata = { title: "My profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { member, eboard } = await requireViewer();
  const prefs = emailEnabled() ? await getEmailPrefs(member.id) : null;
  const options = (Object.keys(EMAIL_PREF) as (keyof typeof EMAIL_PREF)[]).map((kind) => ({
    name: EMAIL_PREF[kind],
    label: EMAIL_KIND_LABEL[kind],
    on: prefs ? prefs[EMAIL_PREF[kind] as keyof typeof prefs] : true,
  }));
  return (
    <>
      <PageHeader eyebrow="Profile" title={member.name}>
        {member.position ? <Tag tone="purple">{member.position}</Tag> : <Tag tone="gray">Brother</Tag>}
        {member.pledge_class && <Tag tone="gold">{member.pledge_class} class</Tag>}
      </PageHeader>
      <section className="card w-full max-w-lg">
        <ProfileForm initial={member} thisYear={Number(dayKey(new Date()).slice(0, 4))} />
      </section>
      {emailEnabled() && (
        <section className="card w-full max-w-lg">
          <h2 className="section-title mb-1">Email me about</h2>
          <p className="mb-2 text-sm text-muted">
            {member.email ? `Sent to ${member.email}.` : "Add your email above to get these."} Everything also shows on the hub.
          </p>
          <EmailPrefsForm options={options} />
        </section>
      )}
      <p className="text-sm text-muted">
        {eboard
          ? "To change a name or position, use E-board → Roster."
          : "Name or position wrong? Ask the VP of Chapter Operations to fix it on the roster."}
      </p>
    </>
  );
}
