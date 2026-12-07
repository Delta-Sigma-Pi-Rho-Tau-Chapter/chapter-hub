import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeader } from "@/components/ui";
import { requireEboard } from "@/lib/session";
import { getSettings } from "@/lib/data";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Chapter settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading label="Loading settings…" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireEboard();
  const settings = await getSettings();
  return (
    <>
      <PageHeader eyebrow="E-board" title="Chapter settings" />
      <SettingsForm settings={settings} />
    </>
  );
}
