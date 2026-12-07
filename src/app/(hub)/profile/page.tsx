import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "@/components/ProfileForm";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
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
  return (
    <>
      <PageHeader eyebrow="Profile" title={member.name}>
        {member.position ? <Tag tone="purple">{member.position}</Tag> : <Tag tone="gray">Brother</Tag>}
      </PageHeader>
      <section className="card w-full max-w-lg">
        <ProfileForm initial={member} thisYear={Number(dayKey(new Date()).slice(0, 4))} />
      </section>
      <p className="text-sm text-muted">
        {eboard
          ? "To change a name or position, use E-board → Roster."
          : "Name or position wrong? Ask the VP of Chapter Operations to fix it on the roster."}
      </p>
    </>
  );
}
