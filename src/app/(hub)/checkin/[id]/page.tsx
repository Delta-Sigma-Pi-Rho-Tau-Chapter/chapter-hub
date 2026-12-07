import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Loading } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { getEvent } from "@/lib/data";
import { fmtWhen } from "@/lib/time";
import { checkIn } from "../actions";

export const metadata: Metadata = { title: "Check in" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ c?: string; done?: string; expired?: string }>;
};

export default function CheckinPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Checkin {...props} />
    </Suspense>
  );
}

async function Checkin({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { member } = await requireViewer();
  const event = await getEvent(id);
  if (!event) notFound();

  return (
    <section className="card mx-auto mt-6 flex w-full max-w-md flex-col gap-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Check in</p>
      <h1 className="text-2xl font-extrabold text-brand">{event.title}</h1>
      <p className="text-sm text-muted">{fmtWhen(event.starts_at)}</p>
      {sp.done ? (
        <>
          <p role="status" className="rounded-lg bg-navy-soft px-4 py-3 font-semibold text-navy">
            You&apos;re checked in, {member.name.split(" ")[0]}.
          </p>
          <Link href="/" className="btn-secondary">
            Go to the dashboard
          </Link>
        </>
      ) : sp.expired || !sp.c ? (
        <p role="alert" className="rounded-lg bg-rose-soft px-4 py-3 font-semibold text-rose-ink">
          This check-in code has expired. Scan the QR code on the screen again.
        </p>
      ) : (
        <form action={checkIn} className="flex flex-col gap-3">
          <input type="hidden" name="event_id" value={event.id} />
          <input type="hidden" name="code" value={sp.c} />
          <p className="text-sm">
            Checking in as <span className="font-semibold">{member.name}</span>.{" "}
            <Link href="/login/who" className="font-semibold text-navy">
              Not you?
            </Link>
          </p>
          <button className="btn-primary h-12 text-base">Check me in</button>
        </form>
      )}
    </section>
  );
}
