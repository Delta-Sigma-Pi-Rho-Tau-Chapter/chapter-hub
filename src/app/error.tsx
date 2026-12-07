"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <section className="card flex w-full max-w-md flex-col gap-3">
        <h1 className="text-xl font-extrabold text-brand">Something went wrong</h1>
        <p className="text-sm leading-relaxed">
          The page couldn&apos;t load. Try again in a moment. If it keeps happening, tell the President or whoever runs
          the site. The details are in the server logs (Vercel → your project → Logs).
        </p>
        <button onClick={() => retry()} className="btn-primary self-start">
          Try again
        </button>
      </section>
    </div>
  );
}
