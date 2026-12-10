"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import { MemberPicker, type PickerMember } from "@/components/MemberPicker";
import { saveGroup, type GroupState } from "./actions";

type Editable = { id: string; name: string; member_ids: string[] };

export function GroupForm({ members, group }: { members: PickerMember[]; group?: Editable }) {
  const [state, action, pending] = useActionState<GroupState, FormData>(saveGroup, {});
  // A fresh form (empty picker) after each new group is saved.
  const formKey = group?.id ?? `new-${state.ok ?? ""}`;
  return (
    <form
      key={formKey}
      onSubmit={(e) => {
        // Submit by hand so a mistake (like no names ticked) does not wipe what was typed.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-3"
    >
      {group && <input type="hidden" name="id" value={group.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Group name
        <input name="name" required maxLength={60} defaultValue={group?.name} className="field" placeholder="Formal committee" />
      </label>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold">Who&apos;s in it</legend>
        <MemberPicker members={members} name="members" initial={group?.member_ids} />
      </fieldset>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : group ? "Save changes" : "Make group"}
        </button>
        {group && (
          <Link href="/eboard/groups" className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
