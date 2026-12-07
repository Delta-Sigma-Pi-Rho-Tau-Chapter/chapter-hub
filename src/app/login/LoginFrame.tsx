import Image from "next/image";
import type { ReactNode } from "react";
import { galleryPhotos } from "@/config/gallery";

/** Shared look for the sign-in screens: a brotherhood photo beside the form. */
export function LoginFrame({ children }: { children: ReactNode }) {
  const photo = galleryPhotos[0];
  return (
    <div className="flex min-h-screen flex-wrap bg-canvas">
      <div className="relative min-h-72 flex-[3_1_480px] overflow-hidden bg-brand">
        {photo && (
          <Image src={photo.src} alt={photo.alt} fill priority sizes="60vw" className="object-cover object-[center_45%]" />
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1a0a30cc] to-transparent px-10 pb-8 pt-20 text-white">
          <p className="text-xs font-bold tracking-[0.08em] text-gold">DELTA SIGMA PI · RHO TAU · RUTGERS</p>
          <p className="mt-1.5 max-w-lg text-3xl font-extrabold leading-tight">Everything the chapter needs, in one place.</p>
        </div>
      </div>
      <div className="flex flex-[2_1_380px] items-center justify-center px-8 py-12">
        <div className="flex w-full max-w-sm flex-col gap-5">
          <div className="flex items-center gap-3">
            <Image src="/crest.jpg" alt="" width={48} height={48} className="rounded-full" />
            <div>
              <p className="text-lg font-extrabold text-brand">Rho Tau Chapter Hub</p>
              <p className="text-sm text-muted">Brothers only</p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
