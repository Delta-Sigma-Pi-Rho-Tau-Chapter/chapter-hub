import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { NavLinks, NavLinksFallback } from "@/components/NavLinks";
import { requireViewer } from "@/lib/session";
import { signOut } from "../login/actions";
import { lockEboard } from "./eboard/actions";

export default function HubLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-wrap">
      <aside className="flex flex-[1_1_220px] flex-col gap-7 bg-brand px-4 py-6 text-white md:max-w-64">
        <Link href="/" className="flex items-center gap-3 px-2">
          <Image src="/crest.jpg" alt="" width={44} height={44} className="rounded-full bg-white" />
          <span>
            <span className="block font-bold">Rho Tau</span>
            <span className="block text-xs text-[#d9ccea]">Rutgers · Chapter Hub</span>
          </span>
        </Link>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
        <Suspense fallback={null}>
          <WhoBox />
        </Suspense>
      </aside>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 p-6 md:p-8">{children}</main>
    </div>
  );
}

async function WhoBox() {
  const { member, eboard } = await requireViewer();
  return (
    <div className="mt-auto rounded-xl bg-brand-mid p-3.5 text-xs leading-relaxed">
      <p className="text-[#d9ccea]">Signed in as</p>
      <p className="text-sm font-semibold">{member.name}</p>
      <p className="font-semibold text-gold">{eboard ? "E-board unlocked" : "Brother access"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href="/login/who" className="rounded-md border border-[#d9ccea] px-2.5 py-1.5 font-semibold text-white">
          Not you?
        </Link>
        {eboard && (
          <form action={lockEboard}>
            <button className="rounded-md border border-[#d9ccea] px-2.5 py-1.5 font-semibold">Lock E-board</button>
          </form>
        )}
        <form action={signOut}>
          <button className="rounded-md border border-[#d9ccea] px-2.5 py-1.5 font-semibold">Sign out</button>
        </form>
      </div>
    </div>
  );
}
