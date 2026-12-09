import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { EmailPrefsForm } from "@/components/EmailPrefsForm";
import { Loading } from "@/components/ui";
import { getEmailPrefs, getMember } from "@/lib/data";
import { EMAIL_KIND_LABEL, EMAIL_PREF, emailSettingsKey } from "@/lib/email";

export const metadata: Metadata = { title: "Email settings", robots: { index: false } };

type Props = { searchParams: Promise<{ m?: string; k?: string }> };

/** Opened from the link at the bottom of every hub email. Works without signing in. */
export default function EmailSettingsPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <Image src="/crest.jpg" alt="" width={44} height={44} className="rounded-full bg-white" />
        <p className="font-bold text-brand">Rho Tau Chapter Hub</p>
      </div>
      <Suspense fallback={<Loading />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Settings({ searchParams }: Props) {
  const { m = "", k = "" } = await searchParams;
  const [member, prefs] = await Promise.all([getMember(m).catch(() => null), getEmailPrefs(m)]);
  if (!member || !prefs || k !== emailSettingsKey(member.id)) {
    return (
      <section className="card">
        <h1 className="text-2xl font-extrabold text-brand">This link doesn&apos;t work</h1>
        <p className="mt-2 text-sm text-muted">Sign in to the hub and change your email settings on your profile.</p>
      </section>
    );
  }
  const options = (Object.keys(EMAIL_PREF) as (keyof typeof EMAIL_PREF)[]).map((kind) => ({
    name: EMAIL_PREF[kind],
    label: EMAIL_KIND_LABEL[kind],
    on: prefs[EMAIL_PREF[kind] as keyof typeof prefs],
  }));
  return (
    <section className="card flex flex-col gap-3">
      <h1 className="text-2xl font-extrabold text-brand">Email settings</h1>
      <p className="text-sm text-muted">
        For {member.name}{member.email ? ` (${member.email})` : ""}. Untick anything you don&apos;t want; you&apos;ll still see it all on the hub.
      </p>
      <EmailPrefsForm options={options} link={{ m: member.id, k }} />
    </section>
  );
}
