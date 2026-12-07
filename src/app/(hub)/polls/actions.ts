"use server";

import { revalidatePath } from "next/cache";
import { requireEboard, requireViewer } from "@/lib/session";
import { db, check } from "@/lib/db";
import { isPollOpen, isUuid } from "@/lib/data";
import { njLocalToIso } from "@/lib/time";

export type PollFormState = { error?: string; ok?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function refresh() {
  revalidatePath("/polls");
  revalidatePath("/");
}

/** E-board creates a poll. Options come one per line. */
export async function createPoll(_prev: PollFormState, form: FormData): Promise<PollFormState> {
  const { member } = await requireEboard();
  const question = text(form, "question").slice(0, 300);
  const details = text(form, "details").slice(0, 2000) || null;
  const options = [
    ...new Set(
      text(form, "options")
        .split(/\r?\n/)
        .map((s) => s.trim().slice(0, 200))
        .filter(Boolean),
    ),
  ];
  const closesLocal = text(form, "closes_at");
  if (!question) return { error: "Write the question." };
  if (options.length < 2) return { error: "Give at least two options, one per line." };
  if (options.length > 25) return { error: "That's a lot of options. Keep it to 25 or fewer." };
  let closes: string | null = null;
  if (closesLocal) {
    try {
      closes = njLocalToIso(closesLocal);
    } catch {
      return { error: "The closing time isn't valid." };
    }
    if (new Date(closes).getTime() <= Date.now()) return { error: "The closing time is in the past." };
  }

  const poll = await db()
    .from("polls")
    .insert({ question, details, allow_multiple: form.get("allow_multiple") === "on", closes_at: closes, author_id: member.id })
    .select("id")
    .single();
  if (poll.error) {
    console.error("Creating poll failed:", poll.error.message);
    return { error: "The poll couldn't be saved. Try again." };
  }
  const opts = await db()
    .from("poll_options")
    .insert(options.map((label, position) => ({ poll_id: poll.data.id, label, position })));
  if (opts.error) {
    await db().from("polls").delete().eq("id", poll.data.id);
    console.error("Creating poll options failed:", opts.error.message);
    return { error: "The poll couldn't be saved. Try again." };
  }
  refresh();
  return { ok: "Poll posted." };
}

/** A brother votes (or changes their vote) while the poll is open. */
export async function vote(form: FormData): Promise<void> {
  const { member } = await requireViewer();
  const pollId = text(form, "poll_id");
  if (!isUuid(pollId)) return;
  const poll = check(
    await db().from("polls").select("allow_multiple, closes_at, options:poll_options(id)").eq("id", pollId).maybeSingle(),
  ) as { allow_multiple: boolean; closes_at: string | null; options: { id: string }[] } | null;
  if (!poll || !isPollOpen(poll)) return;
  const valid = new Set(poll.options.map((o) => o.id));
  let chosen = [...new Set(form.getAll("option_id").map(String))].filter((id) => valid.has(id));
  if (!poll.allow_multiple) chosen = chosen.slice(0, 1);

  check(await db().from("poll_votes").delete().eq("poll_id", pollId).eq("member_id", member.id));
  if (chosen.length > 0) {
    check(
      await db()
        .from("poll_votes")
        .insert(chosen.map((option_id) => ({ poll_id: pollId, option_id, member_id: member.id }))),
    );
  }
  refresh();
}

/** E-board closes a poll now, or reopens it (no closing time). */
export async function setPollOpen(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  const closes = text(form, "open") === "yes" ? null : new Date().toISOString();
  check(await db().from("polls").update({ closes_at: closes }).eq("id", id));
  refresh();
}

export async function deletePoll(form: FormData): Promise<void> {
  await requireEboard();
  const id = text(form, "id");
  if (!isUuid(id)) return;
  check(await db().from("polls").delete().eq("id", id));
  refresh();
}
