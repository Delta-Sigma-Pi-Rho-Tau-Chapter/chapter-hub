import Link from "next/link";
import { setActionItemDone, deleteActionItem } from "@/app/(hub)/meetings/actions";
import { SubmitButton } from "./SubmitButton";
import { Tag } from "./ui";
import type { ActionItem } from "@/lib/data";
import { dayKey, fmtDueDate } from "@/lib/time";

/** One action item with a done/undo button. `who`: the owner's name, when it isn't the viewer. */
export function ActionItemRow({
  item,
  who,
  canToggle,
  canDelete,
  showMeeting,
}: {
  item: ActionItem;
  who?: string;
  canToggle: boolean;
  canDelete?: boolean;
  showMeeting?: boolean;
}) {
  const done = item.done_at !== null;
  const late = !done && item.due_on !== null && item.due_on < dayKey(new Date());
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#efeaf5] py-2.5 first:border-t-0">
      <div className="min-w-0 flex-[1_1_220px]">
        <p className={`text-sm font-semibold ${done ? "text-muted line-through" : ""}`}>{item.title}</p>
        <p className="text-sm text-muted">
          {[who, item.due_on && `due ${fmtDueDate(item.due_on)}`].filter(Boolean).join(" · ")}
          {showMeeting && item.meeting && item.meeting_id && (
            <>
              {who || item.due_on ? " · " : ""}
              from{" "}
              <Link href={`/meetings/${item.meeting_id}`} className="font-semibold text-navy">
                {item.meeting.title}
              </Link>
            </>
          )}
        </p>
      </div>
      {late && <Tag tone="red">Overdue</Tag>}
      {done && <Tag tone="blue">Done</Tag>}
      {canToggle && (
        <form action={setActionItemDone}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="done" value={done ? "0" : "1"} />
          <SubmitButton variant={done ? "plain" : "primary"} pendingLabel="Saving…">
            {done ? "Undo" : "Mark done"}
          </SubmitButton>
        </form>
      )}
      {canDelete && (
        <form action={deleteActionItem}>
          <input type="hidden" name="id" value={item.id} />
          <SubmitButton variant="danger" pendingLabel="Removing…" confirm="Remove this action item?">
            Remove
          </SubmitButton>
        </form>
      )}
    </li>
  );
}
