"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { requestReimbursement, type ReimbursementState } from "./actions";

/** Shrinks a phone photo to about 1600px wide so it uploads quickly (and fits the upload limit). */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 600_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    return blob ? new File([blob], "receipt.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // the server will say if it's too big
  }
}

export function ReimbursementForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<ReimbursementState, FormData>(requestReimbursement, {});
  const form = useRef<HTMLFormElement>(null);
  const [shrinking, setShrinking] = useState(false);
  const busy = pending || shrinking;
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form
      ref={form}
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const f = fd.get("receipt");
        setShrinking(true);
        if (f instanceof File && f.size > 0) fd.set("receipt", await shrink(f));
        setShrinking(false);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Amount ($)
          <input name="amount" required inputMode="decimal" className="field" placeholder="24.99" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Date bought
          <input name="spent_on" type="date" required max={today} defaultValue={today} className="field" />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        What was it for?
        <input name="description" required maxLength={500} className="field" placeholder="Pizza for chapter meeting" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Receipt
        <input name="receipt" type="file" required accept="image/*,application/pdf" className="text-sm" />
        <span className="font-normal text-muted">A photo of the receipt or a PDF.</span>
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !busy && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={busy} className="btn-primary">
        {busy ? "Uploading…" : "Send request"}
      </button>
    </form>
  );
}
