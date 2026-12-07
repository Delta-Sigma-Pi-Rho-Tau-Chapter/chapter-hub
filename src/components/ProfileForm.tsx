"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/welcome/actions";
import { MONTHS } from "@/lib/profile";

type Initial = { email: string | null; birthday: string | null; graduation: string | null };

/** Email, birthday and graduation. With `next`, saving continues there (the one-time welcome screen). */
export function ProfileForm({ initial, next, thisYear }: { initial: Initial; next?: string; thisYear: number }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const years = Array.from({ length: 8 }, (_, i) => thisYear - 1 + i);
  const gradMonth = initial.graduation ? String(Number(initial.graduation.slice(5, 7))) : "";
  const gradYear = initial.graduation ? initial.graduation.slice(0, 4) : "";

  return (
    <form action={action} className="flex flex-col gap-4">
      {next !== undefined && <input type="hidden" name="next" value={next} />}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Personal email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="field"
          defaultValue={initial.email ?? ""}
          placeholder="you@gmail.com"
        />
        <span className="font-normal text-muted">
          A personal email you check and want DSP updates at. Please don&apos;t use your Rutgers email: the school&apos;s filters
          can flag chapter emails as spam. Only the chapter sees it.
        </span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Birthday
        <input name="birthday" type="date" required autoComplete="bday" className="field" defaultValue={initial.birthday ?? ""} />
        <span className="font-normal text-muted">Brothers see the day and month on the dashboard, never the year.</span>
      </label>
      <fieldset className="flex flex-col gap-1.5 text-sm font-semibold">
        <legend className="mb-1.5">Expected graduation</legend>
        <div className="grid grid-cols-2 gap-3">
          <select name="grad_month" required className="field" defaultValue={gradMonth} aria-label="Graduation month">
            <option value="" disabled>
              Month…
            </option>
            {MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          <select name="grad_year" required className="field" defaultValue={gradYear} aria-label="Graduation year">
            <option value="" disabled>
              Year…
            </option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.saved && !pending && <p role="status" className="text-sm font-semibold text-navy">Saved.</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Saving…" : next !== undefined ? "Continue" : "Save"}
      </button>
    </form>
  );
}
