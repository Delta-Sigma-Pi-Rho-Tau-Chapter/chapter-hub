"use client";

import { useState } from "react";

export function CopyButton({
  text,
  label = "Copy link",
  className = "btn-secondary",
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this:", text);
        }
      }}
      aria-live="polite"
      className={className}
    >
      {copied ? "Copied ✓" : label}
    </button>
  );
}
