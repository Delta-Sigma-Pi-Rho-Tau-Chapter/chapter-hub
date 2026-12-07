import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginFrame } from "../login/LoginFrame";
import { ProfileForm } from "@/components/ProfileForm";
import { requireViewer } from "@/lib/session";
import { safeNext } from "@/lib/profile";
import { dayKey } from "@/lib/time";

export const metadata: Metadata = { title: "Welcome" };

type Props = { searchParams: Promise<{ next?: string }> };

export default function WelcomePage({ searchParams }: Props) {
  return (
    <LoginFrame>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Welcome searchParams={searchParams} />
      </Suspense>
    </LoginFrame>
  );
}

async function Welcome({ searchParams }: Props) {
  const { member } = await requireViewer();
  const next = safeNext((await searchParams).next);
  if (member.profile_completed_at) redirect(next);
  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold">Welcome, {member.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted">One quick thing before you start. You only do this once, and you can change it later.</p>
      </div>
      <ProfileForm initial={member} next={next} thisYear={Number(dayKey(new Date()).slice(0, 4))} />
    </>
  );
}
