import "server-only";
import { db, check } from "./db";
import { isUuid, listGroups, listMembers, type Member } from "./data";

/**
 * Who a post is for, from the "Who is this for?" picker:
 *   all · eboard · class:2027 · pledge:Alpha Eta · group:<id> · people (with the ticked names in "people")
 * Returns the label shown on the post (null for the whole chapter) and the active brothers in it.
 */
export async function resolveAudience(
  value: string,
  people: string[],
): Promise<{ label: string | null; members: Member[] } | { error: string }> {
  const active = await listMembers();
  if (!value || value === "all") return { label: null, members: active };
  if (value === "eboard") return { label: "E-board", members: active.filter((m) => m.is_eboard) };

  const cls = /^class:(\d{4})$/.exec(value);
  if (cls) {
    const members = active.filter((m) => m.graduation?.startsWith(cls[1]));
    return members.length ? { label: `Class of ${cls[1]}`, members } : { error: `No brothers are in the Class of ${cls[1]}.` };
  }

  if (value.startsWith("pledge:")) {
    const name = value.slice(7);
    const members = active.filter((m) => m.pledge_class === name);
    return members.length ? { label: `${name} class`, members } : { error: `No active brothers are in the ${name} class.` };
  }

  if (value.startsWith("group:")) {
    const id = value.slice(6);
    const group = isUuid(id) ? (await listGroups()).find((g) => g.id === id) : undefined;
    if (!group) return { error: "That group doesn't exist anymore. Pick another." };
    const ids = new Set(group.member_ids);
    const members = active.filter((m) => ids.has(m.id));
    return members.length ? { label: group.name, members } : { error: `"${group.name}" has no active brothers in it yet.` };
  }

  if (value === "people") {
    const ids = new Set(people.filter(isUuid));
    const members = active.filter((m) => ids.has(m.id));
    if (!members.length) return { error: "Tick at least one name." };
    return { label: members.length === 1 ? members[0].name : `${members.length} brothers`, members };
  }
  return { error: "Pick who this is for." };
}

/** Saves exactly who could see a post that isn't for the whole chapter. */
export async function saveAudience(announcementId: string, members: Member[]): Promise<void> {
  check(
    await db()
      .from("announcement_audience")
      .insert(members.map((m) => ({ announcement_id: announcementId, member_id: m.id }))),
  );
}
