import type { ReactNode } from "react";
import type { AttendanceStatus, EventKind, ExcuseStatus, HoursStatus } from "@/lib/data";

export const KIND_LABEL: Record<EventKind, string> = {
  chapter: "Chapter",
  social: "Social",
  service: "Service",
  professional: "Professional",
  deadline: "Deadline",
  rush: "Rush",
};

/** Tag colors for each event type. Used on the calendar and everywhere events are listed. */
export const KIND_CLASS: Record<EventKind, string> = {
  chapter: "bg-brand-soft text-brand",
  social: "bg-rose-soft text-rose-ink",
  service: "bg-navy-soft text-navy",
  professional: "bg-silver-soft text-silver-ink",
  deadline: "bg-gold-soft text-gold-ink",
  rush: "bg-brand text-gold",
};

export function KindTag({ kind }: { kind: EventKind }) {
  return <span className={`tag ${KIND_CLASS[kind]}`}>{KIND_LABEL[kind]}</span>;
}

type Tone = "blue" | "gold" | "red" | "gray" | "purple";
const TONE: Record<Tone, string> = {
  blue: "bg-navy-soft text-navy",
  gold: "bg-gold-soft text-gold-ink",
  red: "bg-rose-soft text-rose-ink",
  gray: "bg-silver-soft text-silver-ink",
  purple: "bg-brand-soft text-brand",
};

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`tag ${TONE[tone]}`}>{children}</span>;
}

export function StatusTag({ status }: { status: AttendanceStatus | undefined }) {
  if (status === "present") return <Tag tone="blue">Present</Tag>;
  if (status === "excused") return <Tag tone="gold">Excused</Tag>;
  if (status === "absent") return <Tag tone="red">Absent</Tag>;
  return <Tag tone="gray">Not recorded</Tag>;
}

export function ExcuseStatusTag({ status }: { status: ExcuseStatus }) {
  if (status === "approved") return <Tag tone="blue">Excused</Tag>;
  if (status === "denied") return <Tag tone="red">Not excused</Tag>;
  return <Tag tone="gold">Waiting for E-board</Tag>;
}

export function HoursStatusTag({ status }: { status: HoursStatus }) {
  if (status === "approved") return <Tag tone="blue">Approved</Tag>;
  if (status === "rejected") return <Tag tone="red">Not approved</Tag>;
  return <Tag tone="gold">Waiting for approval</Tag>;
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-muted">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl font-extrabold text-brand">{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="text-sm text-muted" role="status">
      {label}
    </p>
  );
}
