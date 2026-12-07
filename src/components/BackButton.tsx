"use client";

import { usePathname, useRouter } from "next/navigation";

/**
 * A back arrow for every page except the dashboard. Phones running the hub from the home screen
 * have no browser back button, so this is their only way back.
 */
export function BackButton({ tone }: { tone: "light" | "dark" }) {
  const router = useRouter();
  const path = usePathname();
  if (path === "/") return null;
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      aria-label="Go back"
      className={`flex min-h-11 shrink-0 items-center gap-1 rounded-lg font-semibold ${
        tone === "dark" ? "min-w-11 justify-center text-white hover:bg-brand-mid" : "px-2 text-sm text-brand hover:bg-brand-soft"
      }`}
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
        <path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {tone === "light" && "Back"}
    </button>
  );
}
