"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { errorText } from "@/lib/api-errors";
import { Icon, Skeleton, cx, type IconName } from "../ui";
import { ActionError, useAction } from "../use-action";

/*
  Panelin ortak parçaları. Kurallar (MASTER.md "Yönetim panelleri"): koyu antrasit, tek vurgu pembe;
  içerik düz panellerde durur; ekranda en çok bir dolu düğme; durum yazıyla söylenir.
*/

export function btn(kind: "main" | "plain" | "quiet" = "plain") {
  return cx(
    "inline-flex h-10 pointer-coarse:h-11 items-center justify-center rounded-lg text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    kind === "main" && "bg-berry px-4 text-on-accent hover:bg-berry-dark",
    kind === "plain" && "border border-field px-4 hover:border-ink hover:bg-line-2",
    kind === "quiet" && "text-ink-2 underline underline-offset-4 hover:text-ink",
  );
}

/* İçeriğin durduğu koyu yüzey. Panel içine panel konmaz. */
export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("min-w-0 rounded-2xl bg-surface p-5 sm:p-6", className)}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold tracking-normal">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/* Geniş ekranda ana içerik ve sağda dar bilgi sütunu; dar ekranda alt alta */
export function Split({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start">
      <div className="min-w-0">{children}</div>
      <aside className="grid gap-6 max-xl:sm:grid-cols-2 max-xl:sm:items-start">{side}</aside>
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-line text-xs font-semibold">
      {initials}
    </span>
  );
}

export function Tile({ icon, on }: { icon: IconName; on?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-11 shrink-0 place-items-center rounded-xl",
        on ? "bg-on-accent/12" : "bg-line-2 text-berry",
      )}
    >
      <Icon name={icon} className="size-5" />
    </span>
  );
}

/* Doluluk halkası; sayı yanında yazıyla da verilir */
export function Ring({ part, whole, size = 64 }: { part: number; whole: number; size?: number }) {
  const pct = whole ? Math.min(100, Math.round((part / whole) * 100)) : 0;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 36 36" aria-hidden className="absolute inset-0 -rotate-90 fill-none stroke-[3.5]">
        <circle cx="18" cy="18" r="15.9" className="stroke-line" />
        <circle cx="18" cy="18" r="15.9" pathLength={100} strokeDasharray={`${pct} 100`} className="stroke-berry" />
      </svg>
      <span className="text-sm font-semibold tabular-nums">%{pct}</span>
    </span>
  );
}

/* Bilgi satırları: solda ad, sağda değer */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line-2">
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-ink-2">{k}</dt>
          <dd className="text-end font-medium wrap-anywhere tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PageHead({
  title,
  back,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="mb-2 inline-flex min-h-9 items-center text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          {back.label}
        </Link>
      )}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-3xl leading-tight font-semibold tracking-[-0.01em] wrap-anywhere">{title}</h1>
        {children}
      </div>
    </div>
  );
}

/* İşlem sonucu: sayfanın üstünde düz bir satır, ekran okuyucuya da söylenir */
export function useNotice() {
  const [text, setText] = useState<ReactNode>("");
  // Next önceki sayfayı gizli tutar; dönünce eski sonuç görünmesin diye sayfadan çıkarken silinir.
  useEffect(() => () => setText(""), []);
  const view = (
    <p role="status" className={text ? "mb-6 rounded-xl border-l-4 border-berry bg-surface px-4 py-3" : undefined}>
      {text}
    </p>
  );
  return [view, setText] as const;
}

/* Tek satırlık süzgeç: seçili olanın altı çizgili */
export function Filter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-6 border-b border-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "-mb-px flex h-11 items-center gap-1.5 border-b-2 text-sm font-medium transition-colors",
            value === o.value ? "border-berry" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="font-normal tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Search({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative w-full sm:w-72">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-field bg-surface pr-3 pl-9 text-sm placeholder:text-muted"
      />
    </div>
  );
}

export const matches = (text: string, q: string) =>
  text.toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr"));

/* Tablo: dar ekranda kendi içinde yana kayar, sayfa kaymaz */
export function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div
      className="relative overflow-x-auto rounded-2xl bg-surface px-5 py-2 sm:px-6"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="w-full text-start text-sm">
        <thead>
          <tr className="border-b border-line text-start">
            {head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className="py-3 pr-5 text-start font-medium whitespace-nowrap text-ink-2 last:pr-0"
              >
                {h || <span className="sr-only">İşlem</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-2">{children}</tbody>
      </table>
    </div>
  );
}

export const td = "py-3.5 pr-5 align-middle last:pr-0";
export const rowLink = "font-medium underline decoration-field underline-offset-4 hover:decoration-ink";

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-surface px-6 py-10 text-ink-2">{children}</p>;
}

/* Liste okunurken ve okunamayınca onun yerinde durur */
export function Skeletons({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="mt-6">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="mt-3 h-11 w-full" />
      ))}
    </div>
  );
}

export function LoadFailed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-surface px-6 py-8">
      <p className="text-ink-2">{errorText(error)}</p>
      <button type="button" onClick={onRetry} className={cx(btn(), "mt-4")}>
        Tekrar dene
      </button>
    </div>
  );
}

export function MoreButton({ onMore, children }: { onMore: () => Promise<void>; children: ReactNode }) {
  const { busy, error, start } = useAction(onMore);
  return (
    <>
      <button type="button" onClick={start} aria-disabled={busy} aria-busy={busy} className={btn()}>
        {busy ? "Yükleniyor…" : children}
      </button>
      <ActionError error={error} />
    </>
  );
}

/*
  Formlar. Alanın `name`i verilir, kimliği useId üretir: Next önceki sayfayı gizli tutar,
  sabit kimlik olsaydı etiket gizli sayfadaki aynı adlı alana gidebilirdi.
*/
const control = "w-full rounded-lg border bg-soft px-3 text-base disabled:bg-surface disabled:text-ink-2";

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  hiddenLabel,
  className,
  children,
}: {
  id: string;
  name?: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  /** Geniş ekranda etiket yalnızca ekran okuyucuya: sütun başlığı olan satırlarda (ör. program adımları); dar ekranda görünür */
  hiddenLabel?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cx("text-sm font-medium", hiddenLabel && "sm:sr-only")}>
        {label}
        {optional && <span className="font-normal text-muted"> (isteğe bağlı)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-not`} className="text-sm font-medium text-no">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-not`} className="text-sm text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

type Own = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  hiddenLabel?: boolean;
  wrap?: string;
};

const common = (id: string, { name, hint, error }: Own) => ({
  id,
  name,
  "aria-invalid": !!error,
  "aria-describedby": error || hint ? `${id}-not` : undefined,
});
const border = (error?: string) => (error ? "border-no" : "border-field");

export function TextField({
  name,
  label,
  hint,
  error,
  optional,
  hiddenLabel,
  wrap,
  className,
  ...rest
}: Own & Omit<ComponentProps<"input">, "id" | "name">) {
  const id = useId();
  const own = { name, label, hint, error, optional, hiddenLabel };
  return (
    <Field id={id} {...own} className={wrap}>
      <input {...common(id, own)} {...rest} className={cx(control, "h-11", border(error), className)} />
    </Field>
  );
}

export function TextArea({
  name,
  label,
  hint,
  error,
  optional,
  wrap,
  ...rest
}: Own & Omit<ComponentProps<"textarea">, "id" | "name">) {
  const id = useId();
  const own = { name, label, hint, error, optional };
  return (
    <Field id={id} {...own} className={wrap}>
      <textarea {...common(id, own)} rows={4} {...rest} className={cx(control, "resize-y py-2.5", border(error))} />
    </Field>
  );
}

export function SelectField({
  name,
  label,
  hint,
  error,
  optional,
  wrap,
  children,
  ...rest
}: Own & Omit<ComponentProps<"select">, "id" | "name">) {
  const id = useId();
  const own = { name, label, hint, error, optional };
  return (
    <Field id={id} {...own} className={wrap}>
      <select {...common(id, own)} {...rest} className={cx(control, "h-11", border(error))}>
        {children}
      </select>
    </Field>
  );
}

export function RadioField<T extends string>({
  name,
  legend,
  value,
  options,
  disabled,
  onChange,
}: {
  name: string;
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  disabled?: boolean;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-x-6">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-10 items-center gap-2.5 pointer-coarse:min-h-11">
            <input
              type="radio"
              name={name}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="size-4 accent-berry"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* Geri alınamaz işlem: düğmenin yerinde sorar */
export function Confirm({
  question,
  detail,
  yes,
  busy,
  onYes,
  onNo,
  children,
}: {
  question: string;
  detail?: string;
  yes: string;
  /** İstek sürüyor */
  busy?: boolean;
  onYes: () => void;
  onNo: () => void;
  children?: ReactNode;
}) {
  return (
    <div role="group" aria-label={question} className="max-w-xl border-l-4 border-berry py-1 pl-4">
      <p className="font-medium">{question}</p>
      {detail && <p className="mt-1 text-sm text-ink-2">{detail}</p>}
      {children}
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={onYes} aria-disabled={busy} aria-busy={busy} className={btn("main")}>
          {busy ? "Gönderiliyor…" : yes}
        </button>
        <button type="button" autoFocus={!children} onClick={onNo} className={btn()}>
          Vazgeç
        </button>
      </div>
    </div>
  );
}

/* İlk hatalı alana gider */
export function focusFirst(form: HTMLElement | null, names: string[]) {
  if (names[0]) form?.querySelector<HTMLElement>(`[name="${CSS.escape(names[0])}"]`)?.focus();
}
