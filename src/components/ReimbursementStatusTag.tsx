import { Tag } from "./ui";
import type { ReimbursementStatus } from "@/lib/data";

export function ReimbursementStatusTag({ status }: { status: ReimbursementStatus }) {
  if (status === "paid") return <Tag tone="blue">Paid back</Tag>;
  if (status === "approved") return <Tag tone="purple">Approved, payment coming</Tag>;
  if (status === "denied") return <Tag tone="red">Not approved</Tag>;
  return <Tag tone="gold">Waiting for VP of Finance</Tag>;
}
