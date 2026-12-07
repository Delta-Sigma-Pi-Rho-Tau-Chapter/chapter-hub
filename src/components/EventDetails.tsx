"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";

/** Everything the popup shows, already formatted on the server (so times are in New Jersey time). */
export type EventInfo = {
  title: string;
  when: string;
  location: string | null;
  kindLabel: string;
  kindClass: string;
  google: boolean;
  required: boolean;
  live: boolean;
  description: string | null;
  /** "Add to my Google Calendar" link (hub events only). */
  addToGoogle: string | null;
  /** Officer links. */
  editHref: string | null;
  qrHref: string | null;
};

/** Makes an event on the calendar tappable: opens a popup with its details. */
export function EventButton({ info, className, children }: { info: EventInfo; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const show = () => {
    setOpen(true);
    // Wait a tick so the dialog is in the page before opening it.
    requestAnimationFrame(() => dialog.current?.showModal());
  };
  return (
    <>
      <button type="button" onClick={show} className={`cursor-pointer text-left ${className ?? ""}`} aria-haspopup="dialog">
        {children}
      </button>
      {open && (
        <dialog
          ref={dialog}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
          aria-labelledby="event-title"
          className="m-auto w-[min(92vw,440px)] rounded-xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-brand/40"
        >
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <h2 id="event-title" className="min-w-0 flex-1 text-xl font-extrabold text-brand">
                {info.title}
              </h2>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close"
                className="-mr-2 -mt-1 flex size-10 shrink-0 items-center justify-center rounded-lg text-2xl leading-none text-muted hover:bg-brand-soft"
              >
                ×
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className={`tag ${info.kindClass}`}>{info.kindLabel}</span>
              {info.live ? (
                <span className="tag bg-gold-soft text-gold-ink">Attendance live</span>
              ) : (
                info.required && <span className="tag bg-brand-soft text-brand">Attendance required</span>
              )}
              {info.google && <span className="tag bg-navy-soft text-navy">From Google Calendar</span>}
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              <div>
                <dt className="font-semibold text-muted">When</dt>
                <dd>{info.when}</dd>
              </div>
              {info.location && (
                <div>
                  <dt className="font-semibold text-muted">Where</dt>
                  <dd>
                    {info.location}
                    {" · "}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.location)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-navy"
                    >
                      Map
                    </a>
                  </dd>
                </div>
              )}
              {info.description && (
                <div>
                  <dt className="font-semibold text-muted">Details</dt>
                  <dd className="max-h-48 overflow-y-auto whitespace-pre-line break-words">{info.description}</dd>
                </div>
              )}
            </dl>
            {info.live && !info.qrHref && (
              <p className="rounded-lg bg-gold-soft px-3 py-2 text-sm text-gold-ink">
                To check in, point your phone camera at the QR code on the screen at the event.
              </p>
            )}
            {(info.addToGoogle || info.editHref || info.qrHref) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {info.qrHref && (
                  <Link href={info.qrHref} className="btn-primary">
                    {info.live ? "Show the QR code" : "Attendance"}
                  </Link>
                )}
                {info.editHref && (
                  <Link href={info.editHref} onClick={() => dialog.current?.close()} className="btn-secondary">
                    Edit
                  </Link>
                )}
                {info.addToGoogle && (
                  <a href={info.addToGoogle} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                    Add to my Google Calendar
                  </a>
                )}
              </div>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
