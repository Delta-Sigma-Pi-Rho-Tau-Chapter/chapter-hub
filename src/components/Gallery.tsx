"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { GalleryPhoto } from "@/config/gallery";

/** Brotherhood slideshow. Moves every 6 seconds unless the viewer prefers reduced motion. */
export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = photos.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;
  const go = (step: number) => setIndex((i) => (i + step + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Brotherhood photos"
      className="relative h-72 overflow-hidden rounded-2xl bg-brand md:h-[360px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {photos.map((p, i) => (
        <Image
          key={p.src}
          src={p.src}
          alt={p.alt}
          fill
          priority={i === 0}
          sizes="(min-width: 768px) 75vw, 100vw"
          aria-hidden={i !== index}
          className={`object-cover object-[center_45%] transition-opacity duration-700 ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-[#1a0a30c7] to-transparent px-6 pb-5 pt-14 text-white">
        <div>
          <p className="text-xs font-bold tracking-[0.08em] text-gold">RHO TAU · RUTGERS</p>
          <p className="mt-1 text-2xl font-bold" aria-live="polite">
            {photos[index].caption}
          </p>
        </div>
        {count > 1 && (
          <div className="flex items-center gap-2">
            <button onClick={() => go(-1)} aria-label="Previous photo" className="size-11 rounded-full border border-white/60 bg-white/10">
              ‹
            </button>
            <span className="min-w-11 text-center text-sm font-semibold">
              {index + 1} / {count}
            </span>
            <button onClick={() => go(1)} aria-label="Next photo" className="size-11 rounded-full border border-white/60 bg-white/10">
              ›
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
