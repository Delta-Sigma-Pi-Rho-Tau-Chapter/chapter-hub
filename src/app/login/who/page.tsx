import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginFrame } from "../LoginFrame";
import { MemberSearch } from "./MemberSearch";
import { readSession } from "@/lib/session";
import { listMembers } from "@/lib/data";
import { isDbConfigured } from "@/lib/db";

export const metadata: Metadata = { title: "Who's signing in?" };

export default function WhoPage() {
  return (
    <LoginFrame>
      <h1 className="text-2xl font-extrabold">Who&apos;s signing in?</h1>
      <Suspense fallback={<p className="text-muted">Loading the roster…</p>}>
        <MemberPicker />
      </Suspense>
      <p className="text-sm text-muted">Not on the list? Ask an E-board member to add you to the roster.</p>
    </LoginFrame>
  );
}

async function MemberPicker() {
  if (!(await readSession())) redirect("/login");
  if (!isDbConfigured()) {
    return (
      <p role="alert" className="rounded-lg bg-gold-soft px-4 py-3 text-sm font-semibold text-gold-ink">
        The database isn&apos;t connected yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY (see SETUP.md, step 3).
      </p>
    );
  }
  const members = await listMembers();
  if (members.length === 0) {
    return <p className="text-sm">The roster is empty. Run supabase/seed.sql or add members in Supabase (see SETUP.md).</p>;
  }
  return <MemberSearch members={members.map((m) => ({ id: m.id, name: m.name }))} />;
}
