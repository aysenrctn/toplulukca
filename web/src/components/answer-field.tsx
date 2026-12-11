import { ANSWER_MAX_LENGTH } from "@/lib/applications";
import type { ApplicationQuestion } from "@/lib/types";
import { cx } from "./ui";

/* Başvuru formundaki tek soru: etiket, cevap alanı, hata ve karakter sayacı */
export function AnswerField({
  question,
  number,
  value,
  error,
  onChange,
  onBlur,
}: {
  question: ApplicationQuestion;
  number?: number;
  value: string;
  error?: string;
  onChange: (v: string) => void;
  onBlur: () => void;
}) {
  const id = `cevap-${question.id}`;
  const near = value.length > ANSWER_MAX_LENGTH * 0.8;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {number !== undefined && <span className="tabular-nums">{number}. </span>}
        {question.text}
        {!question.required && <span className="font-normal text-muted"> (isteğe bağlı)</span>}
      </label>
      <textarea
        id={id}
        rows={3}
        required={question.required}
        maxLength={ANSWER_MAX_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-hata` : `${id}-sayac`}
        className={cx(
          "w-full resize-y rounded-xl border bg-surface px-3.5 py-3 text-base transition-[border-color]",
          error ? "border-no" : "border-field",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        {error ? (
          <p id={`${id}-hata`} className="text-sm font-medium text-no">
            {error}
          </p>
        ) : (
          <span />
        )}
        <p id={`${id}-sayac`} className={cx("shrink-0 text-xs tabular-nums", near ? "text-ink-2" : "text-muted")}>
          {value.length}/{ANSWER_MAX_LENGTH}
        </p>
      </div>
    </div>
  );
}
