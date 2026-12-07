import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/session";
import { getReimbursement } from "@/lib/data";
import { db } from "@/lib/db";

/**
 * Opens a receipt. Receipts are private, so this checks who's asking (the brother who sent it,
 * or officers who handle dues) and then forwards to a link that works for five minutes.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { member, can } = await requireViewer();
  const item = await getReimbursement((await params).id);
  if (!item?.receipt_path || (item.member_id !== member.id && !can.dues)) {
    return new Response("Receipt not found.", { status: 404 });
  }
  const r = await db().storage.from("receipts").createSignedUrl(item.receipt_path, 300);
  if (r.error || !r.data) return new Response("Receipt not found.", { status: 404 });
  redirect(r.data.signedUrl);
}
