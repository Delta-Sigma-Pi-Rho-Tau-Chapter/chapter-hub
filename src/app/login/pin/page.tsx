import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginFrame } from "../LoginFrame";
import { PinForm } from "@/components/PinForm";
import { requireChosenMember } from "@/lib/session";
import { getPinState } from "@/lib/data";
import { pinVersion } from "@/lib/passwords";
import { safeNext } from "@/lib/profile";

export const metadata: Metadata = { title: "Your PIN" };

type Props = { searchParams: Promise<{ next?: string }> };

export default function PinPage({ searchParams }: Props) {
  return (
    <LoginFrame>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Pin searchParams={searchParams} />
      </Suspense>
    </LoginFrame>
  );
}

async function Pin({ searchParams }: Props) {
  const { session, member } = await requireChosenMember();
  const next = safeNext((await searchParams).next);
  const { pin_hash } = await getPinState(member.id);
  if (pin_hash && session.ev === pinVersion(pin_hash)) redirect(next); // already typed on this device
  const first = member.name.split(" ")[0];

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold">{pin_hash ? `Hi, ${first}` : `Make your PIN, ${first}`}</h1>
        <p className="mt-1 text-sm text-muted">
          {pin_hash
            ? "Enter your PIN to sign in on this device."
            : "Your PIN keeps anyone else from signing in as you. You make it once; after that you type it once per device."}
          {member.is_eboard && !pin_hash && " As an officer, it also unlocks your E-board tools."}
        </p>
      </div>
      <PinForm mode={pin_hash ? "enter" : "create"} officer={member.is_eboard} next={next} />
      <p className="text-sm text-muted">
        <Link href="/login/who" className="font-semibold text-navy">
          Not {first}? Pick your name
        </Link>
        <br />
        {pin_hash ? "Forgot your PIN? Ask the President or SVP to reset it." : "Someone already made a PIN for your name? Tell the President or SVP."}
      </p>
    </>
  );
}
