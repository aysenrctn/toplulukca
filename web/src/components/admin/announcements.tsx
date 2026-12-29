"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminAnnouncement } from "@/lib/admin-types";
import { shortDate } from "@/lib/admin";
import { isApiError } from "@/lib/api-errors";
import {
  CONTENT_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  announcementBody,
  announcementChanges,
  announcementPath,
  createAnnouncement,
  loadAnnouncement,
  loadAnnouncements,
  saveAnnouncement,
  setAnnouncementLive,
  validateAnnouncement,
  type AnnouncementDraft,
} from "@/lib/manage-announcements";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";
import { cx } from "../ui";
import { ActionError, useAction } from "../use-action";
import { newId, useCommunity, usePanel, useSlug } from "./store";
import {
  Empty,
  Facts,
  LoadFailed,
  PageHead,
  Panel,
  RadioField,
  Skeletons,
  Split,
  Table,
  TextArea,
  TextField,
  btn,
  focusFirst,
  rowLink,
  td,
  useNotice,
} from "./ui";

export function LiveAnnouncementList() {
  const { data, error, retry } = useLoad(useSlug(), loadAnnouncements);
  return <AnnouncementListView list={data} failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined} />;
}

/* Tasarım incelemesi: örnek veri */
export function AnnouncementList() {
  const { community } = useCommunity();
  return (
    <AnnouncementListView
      list={[...community.announcements].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))}
    />
  );
}

function AnnouncementListView({ list, failed }: { /** Okunana kadar boş */ list?: AdminAnnouncement[]; failed?: ReactNode }) {
  const { base } = usePanel();
  return (
    <>
      <PageHead title="Duyurular">
        <Link href={`${base}/duyurular/yeni`} className={btn("main")}>
          Yeni duyuru
        </Link>
      </PageHead>
      {failed ? (
        failed
      ) : !list ? (
        <Skeletons label="Duyurular yükleniyor" />
      ) : list.length ? (
        <Table label="Duyurular" head={["Duyuru", "Tarih", "Kim görür", "Durum"]}>
          {list.map((a) => (
            <tr key={a.id}>
              <td className={cx(td, "min-w-52")}>
                <Link href={`${base}/duyurular/${a.id}`} className={cx(rowLink, "wrap-anywhere")}>
                  {a.title}
                </Link>
                <span className="mt-0.5 line-clamp-1 text-sm wrap-anywhere text-muted">{a.content}</span>
              </td>
              <td className={cx(td, "whitespace-nowrap tabular-nums")}>{shortDate(a.publishedAt)}</td>
              <td className={cx(td, "whitespace-nowrap")}>{a.visibility === "PUBLIC" ? "Herkes" : "Üyeler"}</td>
              <td className={cx(td, "whitespace-nowrap")}>
                {a.status === "PUBLISHED" ? "Yayında" : "Yayından kaldırıldı"}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>Henüz duyuru yok.</Empty>
      )}
    </>
  );
}

const EMPTY: AnnouncementDraft = { title: "", content: "", visibility: "PUBLIC" };
const draftOf = ({ title, content, visibility }: AdminAnnouncement): AnnouncementDraft => ({ title, content, visibility });
const isDirty = (before: AnnouncementDraft, after: AnnouncementDraft) =>
  Object.keys(announcementChanges(before, after)).length > 0;

function Missing() {
  const { base } = usePanel();
  return <PageHead title="Bu duyuruyu bulamadık" back={{ href: `${base}/duyurular`, label: "Duyurulara dön" }} />;
}

export function LiveAnnouncementEditor({ id }: { id: string }) {
  return id === "yeni" ? <LiveNewAnnouncement /> : <LiveEditAnnouncement key={id} id={id} />;
}

function LiveNewAnnouncement() {
  const slug = useSlug();
  return <AnnouncementForm onSave={(_, v) => createAnnouncement(slug, v)} />;
}

function LiveEditAnnouncement({ id }: { id: string }) {
  const { base } = usePanel();
  const path = announcementPath(useSlug(), id);
  const { data: item, error, retry, update } = useLoad(path, loadAnnouncement, { keep: true });
  // Silinmiş, başka topluluğun ya da hatalı kimlik
  if (!item && isApiError(error, "NOT_FOUND")) return <Missing />;
  if (!item)
    return (
      <>
        <PageHead title="Duyuru" back={{ href: `${base}/duyurular`, label: "Duyurulara dön" }} />
        {error ? <LoadFailed error={error} onRetry={retry} /> : <Skeletons label="Duyuru yükleniyor" />}
      </>
    );

  const run = async (request: Promise<AdminAnnouncement>) => {
    const fresh = await request;
    update(() => fresh);
    return fresh;
  };
  return (
    <AnnouncementForm
      item={item}
      failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined}
      onSave={async (before, v, publish) => {
        // Yayımlama ayrı istektir; arada hata olursa değişiklikler yayında olmayan duyuruda kalır.
        let fresh = item;
        if (isDirty(before, v)) fresh = await run(saveAnnouncement(path, before, v));
        if (publish) fresh = await run(setAnnouncementLive(path, true));
        return fresh;
      }}
      onUnpublish={async () => void (await run(setAnnouncementLive(path, false)))}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function AnnouncementEditor({ id }: { id: string }) {
  const { community, update } = useCommunity();
  const item = community.announcements.find((a) => a.id === id);
  if (!item && id !== "yeni") return <Missing />;
  const put = (saved: AdminAnnouncement) => {
    update((c) => ({
      announcements: item ? c.announcements.map((a) => (a.id === id ? saved : a)) : [...c.announcements, saved],
    }));
    return saved;
  };
  return (
    <AnnouncementForm
      key={id}
      item={item}
      onSave={async (_, v, publish) =>
        put({
          ...(item ?? { id: newId(), publishedAt: TODAY }),
          ...announcementBody(v),
          status: publish ? "PUBLISHED" : (item?.status ?? "PUBLISHED"),
        })
      }
      onUnpublish={async () => void (item && put({ ...item, status: "UNPUBLISHED" }))}
    />
  );
}

function AnnouncementForm({
  item,
  failed,
  onSave,
  onUnpublish,
}: {
  /** Kayıtlı hâli; yeni duyuruda yok */
  item?: AdminAnnouncement;
  /** Sayfaya dönünce bilgiler yenilenemediyse formun üstünde durur */
  failed?: ReactNode;
  /** `before`: düzenlemenin başladığı hâl. Kaydedilmiş hâli döner; başarısızsa ApiError fırlatır. */
  onSave: (before: AnnouncementDraft, after: AnnouncementDraft, publish: boolean) => Promise<AdminAnnouncement>;
  onUnpublish?: () => Promise<void>;
}) {
  const { base } = usePanel();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const focused = useRef<Element>(null);
  const rejected = useRef<string[]>([]);
  const [shown, setShown] = useState(item);
  // Düzenlemenin başladığı hâl: yalnızca buna göre değişen alanlar gönderilir.
  const [start, setStart] = useState<AnnouncementDraft>(() => (item ? draftOf(item) : EMPTY));
  const [v, setV] = useState(start);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [notice, setNotice] = useNotice();
  // Yayında olmayan duyuruda iki kaydetme düğmesi var: "sürüyor" yazısı basılan düğmede çıkar.
  const [publishing, setPublishing] = useState(false);
  const live = item?.status === "PUBLISHED";
  const dirty = isDirty(start, v);

  const show = (a: AdminAnnouncement) => {
    const saved = draftOf(a);
    setStart(saved);
    setV(saved);
    setErrors({});
  };
  // Sayfaya dönünce bilgiler yenilenir; yarım kalan düzenlemenin üstüne yazılmaz.
  if (item && item !== shown) {
    setShown(item);
    if (!dirty || !isDirty(draftOf(item), v)) show(item);
  }

  const set = (patch: Partial<AnnouncementDraft>) => {
    setV((s) => ({ ...s, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };

  const save = useAction(async (publish: boolean) => {
    setNotice("");
    let saved: AdminAnnouncement;
    try {
      saved = await onSave(start, v, publish);
    } catch (e) {
      if (isApiError(e, "VALIDATION_ERROR")) {
        const next = Object.fromEntries(e.details.map((d) => [d.field, "Bu alan kabul edilmedi. Kontrol et."]));
        setErrors(next);
        rejected.current = Object.keys(next);
      }
      throw e;
    }
    if (!item) {
      // Next bu sayfayı gizli tutar; dönünce yayımlanmış duyuru formda durmasın.
      setV(EMPTY);
      return router.push(`${base}/duyurular`);
    }
    // Bu sırada başkasının değiştirdiği alan yanıtla gelir: form kaydedilen hâli gösterir.
    show(saved);
    setNotice(publish ? "Duyuru yeniden yayımlandı." : "Değişiklikler kaydedildi.");
    window.scrollTo({ top: 0 });
  });

  const unpublish = useAction(async () => {
    setNotice("");
    await onUnpublish?.();
    setNotice(
      dirty ? "Duyuru yayından kaldırıldı. Formdaki değişiklikler henüz kaydedilmedi." : "Duyuru yayından kaldırıldı.",
    );
    window.scrollTo({ top: 0 });
  });

  const busy = save.busy || unpublish.busy;
  // Kayıt sürerken alanlar kilitlidir ve odak düşer; kilit açılınca kabul edilmeyen alana, yoksa kalınan yere dönülür.
  useEffect(() => {
    if (busy) return;
    if (rejected.current.length) focusFirst(form.current, rejected.current);
    else if (document.activeElement === document.body && focused.current instanceof HTMLElement)
      focused.current.focus({ preventScroll: true });
    rejected.current = [];
    focused.current = null;
  }, [busy]);

  const submit = (publish: boolean) => {
    if (busy) return;
    const next = validateAnnouncement(v);
    setErrors(next);
    const bad = Object.keys(next);
    if (bad.length) return focusFirst(form.current, bad);
    focused.current = document.activeElement;
    unpublish.clearError();
    setPublishing(publish);
    void save.start(publish);
  };

  return (
    <>
      <PageHead
        title={item ? "Duyuruyu düzenle" : "Yeni duyuru"}
        back={{ href: `${base}/duyurular`, label: "Duyurulara dön" }}
      />
      {notice}
      {failed && <div className="mb-6">{failed}</div>}
      {item && !live && (
        <p className="mb-6 max-w-prose text-ink-2">
          Bu duyuru yayında değil, yalnızca yöneticiler görür. Yeniden yayımlarsan ilk tarihiyle görünür.
        </p>
      )}
      <Split
        side={
          <>
            <Panel title="Böyle görünecek">
              <p className="font-semibold wrap-anywhere">{v.title || "Duyurunun başlığı"}</p>
              <p className="mt-2 max-h-72 overflow-y-auto text-sm wrap-anywhere whitespace-pre-line text-ink-2">
                {v.content || "Duyurunun metni burada görünür."}
              </p>
            </Panel>
            <Panel title="Durum">
              <Facts
                items={[
                  ["Yayın", !item ? "Yeni" : live ? "Yayında" : "Kaldırıldı"],
                  ["Kim görür", v.visibility === "PUBLIC" ? "Herkes" : "Üyeler"],
                  ...(item ? [["Tarih", shortDate(item.publishedAt)] as [string, string]] : []),
                ]}
              />
            </Panel>
          </>
        }
      >
        <Panel>
          <form
            ref={form}
            noValidate
            data-endpoint=""
            onSubmit={(e) => {
              e.preventDefault();
              // Yayında olmayan duyuruda Enter yalnızca kaydeder; yeniden yayımlamak bilinçli bir tıklama ister
              submit(!item);
            }}
          >
            <fieldset disabled={busy} className="min-w-0 space-y-6">
              <TextField
                name="title"
                label="Başlık"
                maxLength={TITLE_MAX_LENGTH}
                value={v.title}
                error={errors.title}
                onChange={(e) => set({ title: e.target.value })}
              />
              <TextArea
                name="content"
                label="Metin"
                rows={8}
                maxLength={CONTENT_MAX_LENGTH}
                value={v.content}
                error={errors.content}
                onChange={(e) => set({ content: e.target.value })}
              />
              <RadioField
                name="visibility"
                legend="Kim görür"
                value={v.visibility}
                onChange={(visibility) => set({ visibility })}
                options={[
                  { value: "PUBLIC", label: "Herkes" },
                  { value: "MEMBERS_ONLY", label: "Yalnızca üyeler" },
                ]}
              />
              <div className="border-t border-line pt-6">
                <div className="flex flex-wrap items-center gap-3">
                  {!item ? (
                    <button type="submit" aria-busy={save.busy} className={btn("main")}>
                      {save.busy ? "Yayımlanıyor…" : "Yayımla"}
                    </button>
                  ) : live ? (
                    <>
                      <button type="submit" disabled={!dirty} aria-busy={save.busy} className={btn("main")}>
                        {save.busy ? "Kaydediliyor…" : "Kaydet"}
                      </button>
                      <button
                        type="button"
                        aria-busy={unpublish.busy}
                        onClick={() => {
                          focused.current = document.activeElement;
                          save.clearError();
                          void unpublish.start();
                        }}
                        className={cx(btn("quiet"), "ml-auto")}
                      >
                        {unpublish.busy ? "Kaldırılıyor…" : "Yayından kaldır"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-busy={save.busy && publishing}
                        onClick={() => submit(true)}
                        className={btn("main")}
                      >
                        {save.busy && publishing ? "Yayımlanıyor…" : "Yeniden yayımla"}
                      </button>
                      <button type="submit" disabled={!dirty} aria-busy={save.busy && !publishing} className={btn()}>
                        {save.busy && !publishing ? "Kaydediliyor…" : "Yayımlamadan kaydet"}
                      </button>
                    </>
                  )}
                </div>
                <ActionError error={save.error ?? unpublish.error} />
              </div>
            </fieldset>
          </form>
        </Panel>
      </Split>
    </>
  );
}
