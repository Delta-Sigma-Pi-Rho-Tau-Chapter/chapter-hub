"use client";

import { useState } from "react";
import Link from "next/link";
import { MemberPicker, type PickerMember } from "@/components/MemberPicker";

export type AudienceOptions = {
  everyone: number;
  eboard: number;
  classes: { year: number; count: number }[];
  pledgeClasses: { name: string; count: number }[];
  groups: { id: string; name: string; count: number }[];
  members: PickerMember[];
};

const n = (count: number) => `${count} ${count === 1 ? "brother" : "brothers"}`;

/** "Who is this for?" on a new post. Sends `audience`, plus `people` when names are hand-picked. */
export function AudiencePicker({ options }: { options: AudienceOptions }) {
  const [value, setValue] = useState("all");
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Who is this for?
        <select name="audience" value={value} onChange={(e) => setValue(e.target.value)} className="field">
          <option value="all">Everyone ({n(options.everyone)})</option>
          <option value="eboard">E-board ({n(options.eboard)})</option>
          {options.pledgeClasses.length > 0 && (
            <optgroup label="Pledge class">
              {options.pledgeClasses.map((c) => (
                <option key={c.name} value={`pledge:${c.name}`}>
                  {c.name} ({n(c.count)})
                </option>
              ))}
            </optgroup>
          )}
          {options.classes.length > 0 && (
            <optgroup label="Graduating class">
              {options.classes.map((c) => (
                <option key={c.year} value={`class:${c.year}`}>
                  Class of {c.year} ({n(c.count)})
                </option>
              ))}
            </optgroup>
          )}
          {options.groups.length > 0 && (
            <optgroup label="Saved groups">
              {options.groups.map((g) => (
                <option key={g.id} value={`group:${g.id}`}>
                  {g.name} ({n(g.count)})
                </option>
              ))}
            </optgroup>
          )}
          <option value="people">Pick names…</option>
        </select>
      </label>
      {value !== "all" && (
        <p className="text-sm text-muted">
          Only they (and officers) will see this post on the hub.
          {options.groups.length === 0 && (
            <>
              {" "}
              Send to the same people often?{" "}
              <Link href="/eboard/groups" className="font-semibold text-navy hover:underline">
                Save a group
              </Link>
              .
            </>
          )}
        </p>
      )}
      {value === "people" && <MemberPicker members={options.members} name="people" />}
    </div>
  );
}
