import type { ReactNode } from "react";

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Plain text with paragraphs, line breaks and clickable links. Nothing is treated as HTML. */
export function PostBody({ text, clamp }: { text: string; clamp?: boolean }) {
  const paragraphs = text.split(/\n\s*\n/);
  return (
    <div className={`flex flex-col gap-3 text-sm leading-relaxed ${clamp ? "line-clamp-4" : ""}`}>
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line break-words">
          {linkify(p)}
        </p>
      ))}
    </div>
  );
}

function linkify(text: string): ReactNode[] {
  return text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
        {part.replace(/^https?:\/\//, "")}
      </a>
    ) : (
      part
    ),
  );
}
