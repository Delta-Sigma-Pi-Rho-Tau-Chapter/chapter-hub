"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { liveCheckin } from "../../../checkin/actions";

/** Shows a QR code that changes every 30 seconds, plus a live count of brothers checked in. */
export function QrPanel({ eventId }: { eventId: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [present, setPresent] = useState<number | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    async function refresh() {
      try {
        const { code, present } = await liveCheckin(eventId);
        const url = `${window.location.origin}/checkin/${eventId}?c=${code}`;
        const image = await QRCode.toDataURL(url, { width: 320, margin: 1, color: { dark: "#330066", light: "#ffffff" } });
        if (alive) {
          setQr(image);
          setPresent(present);
          setError(false);
        }
      } catch {
        if (alive) setError(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [eventId]);

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element -- a generated data URL, not a file
        <img src={qr} alt="Check-in QR code. Brothers scan it with their phone camera." width={260} height={260} className="rounded-xl" />
      ) : (
        <div className="flex size-[260px] items-center justify-center rounded-xl border-2 border-dashed border-silver text-sm text-muted">
          {error ? "Couldn't load the code. Check your connection." : "Loading QR code…"}
        </div>
      )}
      <p className="text-3xl font-extrabold text-brand">
        {present ?? "–"} <span className="text-sm font-semibold text-muted">checked in</span>
      </p>
      <p className="max-w-xs text-sm text-muted">
        The code changes every 30 seconds, so a photo of it texted to someone who isn&apos;t here stops working.
      </p>
    </div>
  );
}
