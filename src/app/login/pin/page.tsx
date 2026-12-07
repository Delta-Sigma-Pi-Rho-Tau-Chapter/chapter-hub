import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginFrame } from "../LoginFrame";
import { PinForm } from "@/components/PinForm";
import { SubmitButton } from "@/components/SubmitButton";
import { requireViewer } from "@/lib/session";
import { getPinState } from "@/lib/data";
import { safeNext } from "@/lib/profile";
import { skipPin } from "./actions";

export const metadata: Metadata = { title: "Officer PIN" };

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
  const { member, officer, eboard } = await requireViewer();
  const next = safeNext((await searchParams).next);
  if (!officer || eboard) redirect(next);
  const hasPin = Boolean((await getPinState(member.id)).pin_hash);

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold">{hasPin ? `Hi, ${member.name.split(" ")[0]}` : "Make your officer PIN"}</h1>
        <p className="mt-1 text-sm text-muted">
          {hasPin
            ? `You're on E-board${member.position ? ` (${member.position})` : ""}. Enter your PIN to use your officer tools on this device.`
            : "Officer tools are protected by your own PIN, so nobody can use them by picking your name. You set it once; after that you type it once per device."}
        </p>
      </div>
      <PinForm mode={hasPin ? "enter" : "create"} next={next} />
      <form action={skipPin} className="flex flex-col gap-2">
        <input type="hidden" name="next" value={next} />
        <SubmitButton variant="none" pendingLabel="One sec…" className="text-sm font-semibold text-navy underline">
          Skip for now (use the hub as a brother)
        </SubmitButton>
      </form>
      <p className="text-sm text-muted">Forgot your PIN? Ask the President or SVP to reset it on the roster.</p>
    </>
  );
}
