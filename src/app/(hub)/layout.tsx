import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { BackButton } from "@/components/BackButton";
import { MobileMenu, MobileMenuFallback } from "@/components/MobileMenu";
import { NavLinks, NavLinksFallback } from "@/components/NavLinks";
import { requireViewer } from "@/lib/session";

function Brand({ small }: { small?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 md:px-2">
      <Image src="/crest.jpg" alt="" width={small ? 36 : 44} height={small ? 36 : 44} className="rounded-full bg-white" />
      <span>
        <span className="block font-bold">Rho Tau</span>
        <span className="brand-sub block text-xs text-[#d9ccea]">Rutgers · Chapter Hub</span>
      </span>
    </Link>
  );
}

export default function HubLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen md:flex">
      {/* Phones: slim top bar plus a tab bar along the bottom (More opens the full list) */}
      <Suspense fallback={<MobileMenuFallback brand={<Brand small />} />}>
        <MobileMenu
          brand={<Brand small />}
          account={
            <Suspense fallback={null}>
              <Account tone="dark" />
            </Suspense>
          }
        >
          <Suspense fallback={<NavLinksFallback />}>
            <Nav />
          </Suspense>
        </MobileMenu>
      </Suspense>

      {/* Tablets and computers: sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-7 overflow-y-auto bg-brand px-4 py-6 text-white md:flex">
        <Brand />
        <Suspense fallback={<NavLinksFallback />}>
          <Nav />
        </Suspense>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 pb-24 sm:p-6 sm:pb-24 md:p-8">
        {/* Computers: back on the left; signed-in name and sign out in the top-right corner */}
        <div className="-mb-3 -mt-2 hidden items-center justify-between md:flex">
          <Suspense fallback={<span />}>
            <BackButton tone="light" />
          </Suspense>
          <span className="flex-1" />
          <Suspense fallback={<div className="h-11" />}>
            <Account tone="light" />
          </Suspense>
        </div>
        {children}
      </main>
    </div>
  );
}

async function Nav() {
  const { officer } = await requireViewer();
  return <NavLinks officer={officer} />;
}

async function Account({ tone }: { tone: "light" | "dark" }) {
  const { member, officer, eboard } = await requireViewer();
  return <AccountMenu name={member.name} position={member.position} officer={officer} eboard={eboard} tone={tone} />;
}
