"use client";

import { useActionState } from "react";
import { saveEmailPrefs, type EmailPrefsState } from "@/app/email-settings/actions";

type Option = { name: string; label: string; on: boolean };

/** Checkboxes for which emails a brother gets. `link`: the member id and key from an email link. */
export function EmailPrefsForm({ options, link }: { options: Option[]; link?: { m: string; k: string } }) {
  const [state, action, pending] = useActionState<EmailPrefsState, FormData>(saveEmailPrefs, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      {link && (
        <>
          <input type="hidden" name="m" value={link.m} />
          <input type="hidden" name="k" value={link.k} />
        </>
      )}
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">Email me about</legend>
        {options.map((o) => (
          <label key={o.name} className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name={o.name} defaultChecked={o.on} className="size-[18px] shrink-0 accent-[#330066]" />
            {o.label}
          </label>
        ))}
      </fieldset>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary self-start">
        {pending ? "Saving…" : "Save email settings"}
      </button>
    </form>
  );
}
