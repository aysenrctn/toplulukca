"use client";

import { useRef, useState } from "react";
import { ClubMark, Icon, buttonClass, cx } from "./ui";
import type { ApplicationQuestion, Club } from "@/lib/types";
import { MAX_QUESTIONS, QUESTION_MAX_LENGTH, validateQuestionText } from "@/lib/applications";

/*
  Kulübün başvuru soruları (karar #1, backend planı 13.1). Sınırlar `lib/applications.ts`te.
  Örnek: kaydet düğmesi sunucuya bağlı değil ve bunu söyler; başarı mesajı vermez.
*/
export function QuestionsEditor({ club }: { club: Club }) {
  const [questions, setQuestions] = useState<ApplicationQuestion[]>(club.questions);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const nextId = useRef(1);
  const form = useRef<HTMLFormElement>(null);

  const dirty = JSON.stringify(questions) !== JSON.stringify(club.questions);
  const full = questions.length >= MAX_QUESTIONS;

  const update = (id: string, patch: Partial<ApplicationQuestion>) => {
    setNotSaved(false);
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const move = (index: number, by: -1 | 1) => {
    setNotSaved(false);
    setQuestions((qs) => {
      const next = [...qs];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  };

  const remove = (id: string) => {
    setNotSaved(false);
    setQuestions((qs) => qs.filter((q) => q.id !== id));
    setErrors((e) => ({ ...e, [id]: "" }));
  };

  const add = () => {
    const id = `yeni-${nextId.current++}`;
    setNotSaved(false);
    setQuestions((qs) => [...qs, { id, text: "", required: false }]);
    // Yeni alan çizildikten sonra odağı ona ver.
    requestAnimationFrame(() => document.getElementById(`soru-${id}`)?.focus());
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = Object.fromEntries(questions.map((q) => [q.id, validateQuestionText(q.text)]));
    setErrors(next);
    const firstBad = questions.find((q) => next[q.id]);
    if (firstBad) {
      form.current?.querySelector<HTMLTextAreaElement>(`#soru-${firstBad.id}`)?.focus();
      return;
    }
    setSending(true);
    // Örnek gecikme: gerçek istek gelince kaldırılacak
    setTimeout(() => {
      setSending(false);
      setNotSaved(true);
    }, 600);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px] lg:items-start">
      <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit} className="min-w-0">
        <h2 className="text-xl font-semibold">Başvuru soruları</h2>
        <p className="mt-2 max-w-prose text-ink-2">
          Kulübe katılmak isteyenler bu soruları cevaplar. En fazla {MAX_QUESTIONS} soru ekleyebilirsin; zorunlu
          olmayanları aday boş bırakabilir.
        </p>
        <ul className="mt-3 max-w-prose list-disc space-y-1 pl-5 text-sm text-ink-2">
          <li>Değişiklik yalnızca bundan sonraki başvurulara uygulanır. Gelmiş başvurular, gönderildikleri andaki sorularla kalır.</li>
          <li>Telefon, adres ya da kimlik numarası gibi kişisel bilgi sorma.</li>
        </ul>

        {questions.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-line px-6 py-8 text-center text-ink-2">
            Soru yok. Adaylar başvururken yalnızca isteğe bağlı kısa bir not yazabilir.
          </p>
        ) : (
          <ol className="mt-6 flex flex-col gap-3">
            {questions.map((q, i) => {
              const id = `soru-${q.id}`;
              const error = errors[q.id];
              return (
                <li key={q.id} className="rounded-2xl border border-line p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={id} className="text-sm font-semibold">
                      {i + 1}. soru
                    </label>
                    <div className="flex items-center">
                      <IconButton
                        label={`${i + 1}. soruyu yukarı taşı`}
                        icon="up"
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      />
                      <IconButton
                        label={`${i + 1}. soruyu aşağı taşı`}
                        icon="down"
                        disabled={i === questions.length - 1}
                        onClick={() => move(i, 1)}
                      />
                      <button
                        type="button"
                        onClick={() => remove(q.id)}
                        aria-label={`${i + 1}. soruyu kaldır`}
                        className={cx(buttonClass("ghost", "sm"), "ml-1")}
                      >
                        Kaldır
                      </button>
                    </div>
                  </div>
                  <textarea
                    id={id}
                    rows={2}
                    maxLength={QUESTION_MAX_LENGTH}
                    value={q.text}
                    onChange={(e) => update(q.id, { text: e.target.value })}
                    onBlur={() => setErrors((s) => ({ ...s, [q.id]: validateQuestionText(q.text) }))}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${id}-hata` : `${id}-sayac`}
                    className={cx(
                      "mt-2 w-full resize-y rounded-xl border bg-surface px-3.5 py-3 text-base transition-[border-color]",
                      error ? "border-no" : "border-field",
                    )}
                  />
                  <div className="mt-1.5 flex items-start justify-between gap-3">
                    {error ? (
                      <p id={`${id}-hata`} className="text-sm font-medium text-no">
                        {error}
                      </p>
                    ) : (
                      <span />
                    )}
                    <p id={`${id}-sayac`} className="shrink-0 text-xs text-muted tabular-nums">
                      {q.text.length}/{QUESTION_MAX_LENGTH}
                    </p>
                  </div>
                  <label className="mt-2 flex h-11 w-fit items-center gap-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) => update(q.id, { required: e.target.checked })}
                      className="size-5 accent-berry"
                    />
                    Zorunlu
                  </label>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-4">
          <button type="button" onClick={add} disabled={full} className={buttonClass("outline", "sm")}>
            <Icon name="plus" />
            Soru ekle
          </button>
          {full && <p className="mt-2 text-xs text-muted">En fazla {MAX_QUESTIONS} soru eklenebilir.</p>}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-line-2 pt-6">
          <button type="submit" disabled={sending || !dirty} aria-busy={sending} className={buttonClass("primary")}>
            {sending ? "Kaydediliyor…" : "Soruları kaydet"}
          </button>
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setQuestions(club.questions);
                setErrors({});
                setNotSaved(false);
              }}
              className={buttonClass("ghost")}
            >
              Değişiklikleri geri al
            </button>
          )}
        </div>
        <p role="status" className={cx("mt-3 text-xs", notSaved ? "font-medium text-no" : "text-muted")}>
          {notSaved
            ? "Kaydedilmedi: bu form henüz sunucuya bağlı değil. Backend hazır olunca sorular buradan kaydedilecek."
            : dirty
              ? "Kaydedilmemiş değişikliklerin var."
              : "Önizleme: bu form henüz sunucuya bağlı değil."}
        </p>
      </form>

      <Preview club={club} questions={questions} />
    </div>
  );
}

/* Adayın göreceği başvuru penceresinin sade bir kopyası (etkileşimsiz) */
function Preview({ club, questions }: { club: Club; questions: ApplicationQuestion[] }) {
  const shown = questions.filter((q) => q.text.trim());
  return (
    <aside aria-labelledby="onizleme-baslik" className="lg:sticky lg:top-24">
      <h2 id="onizleme-baslik" className="text-base font-semibold">
        Aday böyle görecek
      </h2>
      <div className="mt-3 rounded-2xl border border-line bg-soft p-5">
        <div className="flex items-center gap-3">
          <ClubMark club={club} size="sm" />
          <p className="font-semibold">Katılım başvurusu</p>
        </div>
        <div className="mt-4 space-y-4">
          {shown.length ? (
            shown.map((q, i) => (
              <div key={q.id}>
                <p className="text-sm font-semibold break-words">
                  {shown.length > 1 && <span className="tabular-nums">{i + 1}. </span>}
                  {q.text}
                  {!q.required && <span className="font-normal text-muted"> (isteğe bağlı)</span>}
                </p>
                <div aria-hidden className="mt-1.5 h-16 rounded-lg border border-line bg-surface" />
              </div>
            ))
          ) : (
            <div>
              <p className="text-sm font-semibold">
                Kulübe kısa bir not <span className="font-normal text-muted">(isteğe bağlı)</span>
              </p>
              <div aria-hidden className="mt-1.5 h-16 rounded-lg border border-line bg-surface" />
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function IconButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: "up" | "down";
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-ink-2 transition-colors hover:bg-line-2 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <Icon name={icon} className="size-5" />
    </button>
  );
}
