"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MAX_QUESTIONS, QUESTION_MAX_LENGTH, SHORT_DESCRIPTION_MAX_LENGTH } from "@/lib/admin";
import type { CommunityPage } from "@/lib/admin-types";
import { isApiError } from "@/lib/api-errors";
import { clubInitials } from "@/lib/communities";
import { fieldOf, loadPage, savePage, type PageData } from "@/lib/manage";
import type { Category, Tint } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { categoryTint, cx, tintBg } from "../ui";
import { ActionError, useAction } from "../use-action";
import { newId, useCommunity, useOverview, usePanel } from "./store";
import {
  Facts,
  LoadFailed,
  PageHead,
  Panel,
  SelectField,
  Skeletons,
  Split,
  TextArea,
  TextField,
  btn,
  focusFirst,
  useNotice,
} from "./ui";

const COLORS: Record<Tint, string> = {
  pink: "Pembe",
  peach: "Şeftali",
  sage: "Adaçayı",
  butter: "Tereyağı",
  lilac: "Lila",
  coral: "Mercan",
  mint: "Nane",
  sand: "Kum",
};

/* Sayfa bilgileri ve başvuru soruları tek formdur, tek düğmeyle kaydedilir (PATCH /manage/:slug/community). */
export function LiveCommunityPage() {
  const { community } = usePanel();
  const { slug, name } = community;
  const { data, error, retry, update } = useLoad(slug, loadPage, { keep: true });
  const members = useOverview().data?.memberCount;
  if (!data)
    return (
      <>
        <PageHead title="Topluluk sayfası" />
        {error ? <LoadFailed error={error} onRetry={retry} /> : <Skeletons label="Sayfa bilgileri yükleniyor" />}
      </>
    );
  return (
    <PageForm
      name={name}
      members={members}
      saved={data}
      failed={error ? <LoadFailed error={error} onRetry={retry} /> : null}
      onSave={async (before, after) => {
        const fresh = await savePage(slug, before, after);
        update(() => fresh);
        return fresh;
      }}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function CommunityPageForm() {
  const { community, update } = useCommunity();
  const { page, questions, slug, name, members } = community;
  return (
    <PageForm
      key={slug}
      name={name}
      members={members.length}
      saved={{ page, questions }}
      onSave={async (_, after) => {
        update(() => after);
        return after;
      }}
    />
  );
}

const same = (a: PageData, b: PageData) => JSON.stringify([a.page, a.questions]) === JSON.stringify([b.page, b.questions]);

function PageForm({
  name,
  members,
  saved,
  failed,
  onSave,
}: {
  name: string;
  members?: number;
  saved: PageData;
  /** Sayfaya dönünce bilgiler yenilenemediyse formun üstünde durur */
  failed?: ReactNode;
  /** Kaydedilmiş hâli döner; başarısızsa ApiError fırlatır */
  onSave: (before: PageData, after: PageData) => Promise<PageData>;
}) {
  const form = useRef<HTMLFormElement>(null);
  const focused = useRef<Element>(null);
  const rejected = useRef<string[]>([]);
  // Düzenlemenin başladığı hâl: yalnızca buna göre değişen alanlar gönderilir.
  const [start, setStart] = useState(saved);
  const [page, setPage] = useState(saved.page);
  const [questions, setQuestions] = useState(saved.questions);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useNotice();
  const dirty = !same({ page, questions }, start);

  const show = (data: PageData) => {
    setStart(data);
    setPage(data.page);
    setQuestions(data.questions);
  };
  // Sayfaya dönünce bilgiler yeniden okunur. Yarım kalan düzenleme varsa üstüne yazılmaz.
  if (!dirty && !same(saved, start)) show(saved);

  const save = useAction(async () => {
    setNotice("");
    try {
      show(await onSave(start, { page, questions }));
    } catch (e) {
      const fields = isApiError(e, "VALIDATION_ERROR") ? e.details.map((d) => fieldOf(d.field, questions)) : [];
      setErrors(Object.fromEntries(fields.map((f) => [f, "Bu alan kabul edilmedi. Metni kontrol et."])));
      rejected.current = fields;
      throw e;
    }
    setNotice("Değişiklikler kaydedildi.");
    window.scrollTo({ top: 0 });
  });
  // Kayıt sürerken alanlar kilitlidir ve odak düşer; kilit açılınca kabul edilmeyen alana, yoksa kalınan alana dönülür.
  useEffect(() => {
    if (save.busy) return;
    if (rejected.current.length) focusFirst(form.current, rejected.current);
    else if (document.activeElement === document.body && focused.current instanceof HTMLElement)
      focused.current.focus({ preventScroll: true });
    rejected.current = [];
    focused.current = null;
  }, [save.busy]);

  const set = (patch: Partial<CommunityPage>) => {
    setPage((p) => ({ ...p, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  const text = (k: "shortDescription" | "description" | "audience" | "joinCondition" | "meetingFrequency") => ({
    name: k,
    value: page[k],
    error: errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value }),
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!page.shortDescription.trim()) next.shortDescription = "Kısa tanıtımı yaz.";
    if (!page.description.trim()) next.description = "Topluluğu bir iki cümleyle anlat.";
    questions.forEach((q) => {
      if (!q.text.trim()) next[q.id] = "Soruyu yaz ya da kaldır.";
    });
    setErrors(next);
    const bad = ["shortDescription", "description", ...questions.map((q) => q.id)].filter((k) => next[k]);
    if (bad.length) return focusFirst(form.current, bad);
    focused.current = document.activeElement;
    void save.start();
  };

  const moveUp = (i: number) =>
    setQuestions((qs) => {
      const next = [...qs];
      [next[i - 1], next[i]] = [next[i], next[i - 1]];
      return next;
    });

  return (
    <>
      <PageHead title="Topluluk sayfası" />
      {notice}
      {failed && <div className="mb-6">{failed}</div>}
      <Split
        side={
          <Preview name={name} page={page} questions={questions.length} members={members} />
        }
      >
        <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit} className="grid gap-6">
          <fieldset disabled={save.busy} className="grid min-w-0 gap-6">
            <Panel title="Sayfa bilgileri">
              <div className="space-y-6">
                <p className="text-ink-2">Topluluğun adını ve adresini platform yöneticisi değiştirir.</p>
                <TextField
                  label="Kısa tanıtım"
                  hint="Topluluk kartında görünür."
                  maxLength={SHORT_DESCRIPTION_MAX_LENGTH}
                  {...text("shortDescription")}
                />
                <TextArea label="Tanıtım" rows={6} maxLength={3000} {...text("description")} />
                <SelectField
                  name="category"
                  label="Kategori"
                  value={page.category}
                  onChange={(e) => set({ category: e.target.value as Category })}
                  wrap="sm:max-w-xs"
                >
                  {Object.keys(categoryTint).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </SelectField>
                <fieldset>
                  <legend className="text-sm font-medium">Renk</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(Object.keys(COLORS) as Tint[]).map((t) => (
                      <label
                        key={t}
                        title={COLORS[t]}
                        className={cx(
                          "relative grid size-11 cursor-pointer place-items-center rounded-lg border-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-berry",
                          page.brandColor === t ? "border-berry" : "border-transparent",
                        )}
                      >
                        <input
                          type="radio"
                          name="brandColor"
                          checked={page.brandColor === t}
                          onChange={() => set({ brandColor: t })}
                          className="sr-only"
                        />
                        <span className="sr-only">{COLORS[t]}</span>
                        <span aria-hidden className={cx("size-8 rounded-md", tintBg[t])} />
                      </label>
                    ))}
                  </div>
                  <p aria-hidden className="mt-1.5 text-sm text-muted">
                    {COLORS[page.brandColor]}
                  </p>
                </fieldset>
                <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
                  <TextField
                    label="Kimler katılabilir"
                    hint="Örneğin: bütün öğrenciler"
                    optional
                    maxLength={120}
                    {...text("audience")}
                  />
                  <TextField label="Katılım koşulu" optional maxLength={120} {...text("joinCondition")} />
                  <TextField label="Ne sıklıkla buluşuyorsunuz?" optional maxLength={120} {...text("meetingFrequency")} />
                </div>
              </div>
            </Panel>

            <Panel title="Başvuru soruları">
              <p className="text-ink-2">
                Başvuran hepsini cevaplar. Değişiklik yalnızca yeni başvurulara uygulanır. Sağlık, din, siyasi görüş ya
                da kimlik numarası gibi hassas bilgileri sorma.
              </p>
              <ol className="mt-5 space-y-5">
                {questions.map((q, i) => (
                  <li key={q.id}>
                    <TextField
                      name={q.id}
                      label={`${i + 1}. soru`}
                      maxLength={QUESTION_MAX_LENGTH}
                      value={q.text}
                      error={errors[q.id]}
                      onChange={(e) => {
                        const value = e.target.value;
                        setQuestions((qs) => qs.map((x) => (x.id === q.id ? { ...x, text: value } : x)));
                        setErrors((s) => ({ ...s, [q.id]: "" }));
                      }}
                    />
                    <div className="mt-1 flex gap-6">
                      {i > 0 && (
                        <button type="button" onClick={() => moveUp(i)} className={btn("quiet")}>
                          Yukarı taşı<span className="sr-only">: {i + 1}. soru</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setQuestions((qs) => qs.filter((x) => x.id !== q.id))}
                        className={btn("quiet")}
                      >
                        Kaldır<span className="sr-only">: {i + 1}. soru</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              {questions.length < MAX_QUESTIONS ? (
                <button
                  type="button"
                  onClick={() => {
                    const id = newId();
                    setQuestions((qs) => [...qs, { id, text: "" }]);
                    requestAnimationFrame(() => focusFirst(form.current, [id]));
                  }}
                  className={cx(btn(), "mt-5")}
                >
                  Soru ekle
                </button>
              ) : (
                <p className="mt-5 text-sm text-muted">En fazla {MAX_QUESTIONS} soru sorulabilir.</p>
              )}
            </Panel>
          </fieldset>

          <div>
            <button
              type="submit"
              disabled={!dirty}
              aria-disabled={save.busy}
              aria-busy={save.busy}
              className={btn("main")}
            >
              {save.busy ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <ActionError error={save.error} />
          </div>
        </form>
      </Split>
    </>
  );
}

/* Ziyaretçinin topluluk listesinde göreceği kart. İşaretteki yazı her pastelde koyudur. */
function Preview({
  name,
  page,
  questions,
  members,
}: {
  name: string;
  page: CommunityPage;
  questions: number;
  /** Okunana kadar boş */
  members?: number;
}) {
  return (
    <>
      <Panel title="Kartta böyle görünür">
        <span
          aria-hidden
          className={cx(
            "grid size-14 place-items-center rounded-2xl text-lg font-semibold text-rail",
            tintBg[page.brandColor],
          )}
        >
          {clubInitials(name)}
        </span>
        <p className="mt-4 text-lg leading-snug font-semibold">{name}</p>
        <p className="mt-0.5 text-sm text-muted">
          {page.category}
          {members !== undefined && `, ${members} üye`}
        </p>
        <p className="mt-3 text-sm wrap-anywhere text-ink-2">
          {page.shortDescription || "Kısa tanıtım burada görünür."}
        </p>
      </Panel>
      <Panel title="Başvuran ne görür">
        <Facts
          items={[
            ["Soru", questions || "Yok"],
            ["Kimler katılabilir", page.audience || "Yazılmadı"],
            ["Koşul", page.joinCondition || "Yazılmadı"],
            ["Buluşma", page.meetingFrequency || "Yazılmadı"],
          ]}
        />
      </Panel>
    </>
  );
}
