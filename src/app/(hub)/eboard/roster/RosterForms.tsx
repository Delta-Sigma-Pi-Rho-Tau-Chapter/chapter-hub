"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { addMembers, saveMember, type RosterState } from "../actions";

type Editable = { id: string; name: string; email: string | null; position: string | null; is_eboard: boolean; pledge_class: string | null };

/** Pledge class box with the classes already in use as suggestions. */
function ClassField({ classes, value, hint }: { classes: string[]; value?: string | null; hint: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      Pledge class
      <input name="pledge_class" list="pledge-classes" className="field" defaultValue={value ?? ""} placeholder="Alpha Theta" />
      <datalist id="pledge-classes">
        {classes.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <span className="font-normal text-muted">{hint}</span>
    </label>
  );
}

/** Add one brother, or edit `member` when given. */
export function MemberForm({ member, isSelf, classes }: { member?: Editable; isSelf?: boolean; classes: string[] }) {
  const [state, action, pending] = useActionState<RosterState, FormData>(saveMember, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form key={member?.id ?? "new"} ref={form} action={action} className="flex flex-col gap-3">
      {member && <input type="hidden" name="id" value={member.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Name (as it should appear)
        <input name="name" required className="field" defaultValue={member?.name} placeholder="First Last" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Email
        <input name="email" type="email" className="field" defaultValue={member?.email ?? ""} placeholder="Optional" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Position
        <input name="position" className="field" defaultValue={member?.position ?? ""} placeholder="Leave empty for brothers" />
        <span className="font-normal text-muted">
          Spell officer titles exactly (like &ldquo;VP of Finance&rdquo;): they decide who can use dues, hours and attendance.
        </span>
      </label>
      <ClassField
        classes={classes}
        value={member?.pledge_class}
        hint="Filled in from rutgersdsp.org/brothers. Set it here for brothers not on the website yet."
      />
      <label className="flex items-center gap-2.5 text-sm">
        <input name="is_eboard" type="checkbox" className="size-[18px]" defaultChecked={member?.is_eboard} disabled={isSelf} />
        On the E-board{isSelf && " (you can't remove yourself)"}
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : member ? "Save changes" : "Add to roster"}
        </button>
        {member && (
          <Link href="/eboard/roster" className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}

/** Paste a pledge class: one name per line, optionally "Name, Position". */
export function BulkAddForm({ classes }: { classes: string[] }) {
  const [state, action, pending] = useActionState<RosterState, FormData>(addMembers, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        One brother per line
        <textarea name="names" required rows={6} className="field py-2" placeholder={"Jordan Lee\nPriya Shah\nAlex Kim, Social Chair"} />
        <span className="font-normal text-muted">
          Add a comma and a position if they have one. You can paste a column straight from a spreadsheet. Names already on the roster
          are skipped.
        </span>
      </label>
      <ClassField classes={classes} hint="Optional. Everyone above gets this class." />
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Adding…" : "Add everyone"}
      </button>
    </form>
  );
}
