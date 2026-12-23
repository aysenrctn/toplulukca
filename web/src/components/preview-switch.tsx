"use client";

import { PREVIEW } from "@/config/preview";
import { cx } from "./ui";

/* Yalnızca tasarım incelemesinde (config/preview.ts): sayfanın farklı durumlarını göstermeye yarar. */
export function PreviewSwitch<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  if (!PREVIEW) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full border border-dashed border-ink-2/40 bg-surface/95 p-1 pl-3 text-xs shadow-sm max-sm:bottom-24">
      <span className="mr-1 font-semibold text-muted">Önizleme</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-full px-2.5 py-1 font-medium",
            o.value === value ? "bg-ink text-on-accent" : "text-ink-2 hover:bg-line-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
