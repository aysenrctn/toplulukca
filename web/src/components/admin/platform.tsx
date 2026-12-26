"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { institution } from "@/config/institution";
import { EMAIL, PERMISSIONS, SHORT_DESCRIPTION_MAX_LENGTH, shortDate, toSlug } from "@/lib/admin";
import type { OpeningRequest, Permission, PlatformAdmin, PlatformCommunity } from "@/lib/admin-types";
import { ERROR_TEXT, isApiError, type ApiErrorCode } from "@/lib/api-errors";
import { CITIES, type City } from "@/lib/cities";
import {
  addAdmin,
  changeCommunity,
  communitiesPath,
  loadCommunities,
  loadCommunity,
  openCommunity,
  removeAdmin,
  removeBlock,
  revokeBlock,
  revokePermission,
  type CommunityChanges,
  type CommunityFilter,
  type NewCommunityInput,
  type StatusCounts,
} from "@/lib/platform";
import type { Category } from "@/lib/types";
import { useList } from "@/lib/use-list";
import { useLoad } from "@/lib/use-load";
import { categoryTint, cx } from "../ui";
import { ActionError, useAction } from "../use-action";
import { newId, usePlatform } from "./store";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  LoadFailed,
  MoreButton,
  PageHead,
  Panel,
  Search,
  SelectField,
  Skeletons,
  Split,
  Table,
  TextArea,
  TextField,
  btn,
  focusFirst,
  matches,
  rowLink,
  td,
  useNotice,
} from "./ui";

const LIST_PAGE = 25;

/*
  Platform yöneticisi (plan 7.10). Başvuru cevapları, üye ve katılımcı listeleri burada hiç yoktur:
  bu rol toplulukların özel verisine erişim vermez (plan 3.1).
*/
export function LiveCommunityList() {
  const [q, setQ] = useState("");
  const [show, setShow] = useState<CommunityFilter>("all");
  // Her harfte istek atılmasın diye yazma durunca aranır.
  const [asked, setAsked] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAsked(q), 300);
    return () => clearTimeout(timer);
  }, [q]);
  const list = useList(communitiesPath({ q: asked, show, limit: LIST_PAGE }), LIST_PAGE, loadCommunities);
  // Kenardaki toplam bütün toplulukların sayısıdır, aramadan etkilenmez; sekmelerdeki sayılar aramaya uyar.
  const totals = useLoad(communitiesPath({ q: "", show: "all", limit: 1 }), loadCommunities);
  return (
    <ListView
      q={q}
      onSearch={setQ}
      show={show}
      onShow={setShow}
      list={list.data?.items}
      failed={list.error ? <LoadFailed error={list.error} onRetry={list.retry} /> : undefined}
      counts={list.data?.counts}
      totals={totals.data?.counts}
      onMore={list.hasMore ? list.more : undefined}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function CommunityList() {
  const { communities, requests } = usePlatform();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<CommunityFilter>("all");
  const found = communities.filter((c) => matches(`${c.name} ${c.slug}`, q));
  const countOf = (list: PlatformCommunity[]) => {
    const active = list.filter((c) => c.isActive).length;
    return { active, passive: list.length - active };
  };
  return (
    <ListView
      q={q}
      onSearch={setQ}
      show={show}
      onShow={setShow}
      list={found
        .filter((c) => show === "all" || c.isActive === (show === "active"))
        .sort((a, b) => a.name.localeCompare(b.name, "tr"))}
      counts={countOf(found)}
      totals={countOf(communities)}
      waiting={requests.filter((x) => x.status === "PENDING")}
    />
  );
}

function ListView({
  q,
  onSearch,
  show,
  onShow,
  list,
  failed,
  counts,
  totals,
  waiting = [],
  onMore,
}: {
  q: string;
  onSearch: (q: string) => void;
  show: CommunityFilter;
  onShow: (s: CommunityFilter) => void;
  /** Okunana kadar boş */
  list?: PlatformCommunity[];
  /** Okunamadıysa listenin yerine */
  failed?: ReactNode;
  counts?: StatusCounts;
  totals?: StatusCounts;
  waiting?: OpeningRequest[];
  onMore?: () => Promise<void>;
}) {
  return (
    <>
      <PageHead title="Topluluklar">
        <Search label="Ad ya da adres ara" value={q} onChange={onSearch} />
      </PageHead>
      <Split
        side={
          <>
            <Panel title="Toplam">
              <Facts
                items={[
                  ["Topluluk", totals ? totals.active + totals.passive : "…"],
                  ["Aktif", totals?.active ?? "…"],
                  ["Pasif", totals?.passive ?? "…"],
                ]}
              />
              <Link href="/platform/yeni" className={cx(btn("main"), "mt-5 w-full")}>
                Topluluk aç
              </Link>
            </Panel>
            {waiting.length > 0 && (
              <Panel
                title="Bekleyen talepler"
                action={
                  <Link
                    href="/platform/talepler"
                    className="text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
                  >
                    Hepsi
                  </Link>
                }
              >
                <ul className="divide-y divide-line-2">
                  {waiting.slice(0, 4).map((x) => (
                    <li key={x.id} className="py-2.5 first:pt-0 last:pb-0">
                      <span className="block font-medium">{x.community}</span>
                      <span className="text-sm text-muted">
                        {x.fullName}, {shortDate(x.requestedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        }
      >
        <Filter
          label="Topluluk durumu"
          value={show}
          onChange={onShow}
          options={[
            { value: "all", label: "Hepsi", count: counts && counts.active + counts.passive },
            { value: "active", label: "Aktif", count: counts?.active },
            { value: "passive", label: "Pasif", count: counts?.passive },
          ]}
        />
        {failed ? (
          <div className="mt-6">{failed}</div>
        ) : !list ? (
          <Skeletons label="Topluluklar yükleniyor" />
        ) : list.length ? (
          <div className="mt-6">
            <Table label="Topluluklar" head={["Topluluk", "Kategori", "Yönetici", "Durum"]}>
              {list.map((c) => (
                <tr key={c.id}>
                  <td className={cx(td, "min-w-52")}>
                    <Link href={`/platform/${c.id}`} className={rowLink}>
                      {c.name}
                    </Link>
                    <span className="mt-0.5 block text-sm text-muted">/k/{c.slug}</span>
                  </td>
                  <td className={cx(td, "whitespace-nowrap")}>{c.category}</td>
                  <td className={cx(td, "tabular-nums")}>{c.admins.length}</td>
                  <td className={td}>{c.isActive ? "Aktif" : "Pasif"}</td>
                </tr>
              ))}
            </Table>
            {onMore && (
              <div className="mt-5">
                <MoreButton onMore={onMore}>Daha fazla göster</MoreButton>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl bg-surface px-6 py-10 text-ink-2">
            {q.trim() ? `“${q.trim()}” için topluluk bulunamadı.` : "Bu listede topluluk yok."}
          </p>
        )}
      </Split>
    </>
  );
}

const SLUG_MAX_LENGTH = 80;
/* Başka toplulukta kullanılıp kullanılmadığını sunucu söyler */
const slugError = (slug: string) => {
  if (!slug) return "Adresi yaz.";
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
    ? ""
    : "Yalnızca küçük harf, rakam ve kısa çizgi kullan. Örnek: robotik";
};
/* Talepteki anlatım 1000 karaktere kadar olabilir; forma hazır geldiği için maxLength onu kesmez. */
const shortDescriptionError = (v: string) => {
  if (!v) return "Kısa tanıtımı yaz.";
  return v.length > SHORT_DESCRIPTION_MAX_LENGTH
    ? `En fazla ${SHORT_DESCRIPTION_MAX_LENGTH} karakter olabilir, şu an ${v.length}. Kısalt.`
    : "";
};
const emailError = (v: string) => {
  if (!v) return "Yöneticinin e-postasını yaz.";
  return EMAIL.test(v) ? "" : "Bu e-posta adresi eksik görünüyor. Örnek: ad@ornek.com";
};

type FormErrors = Record<string, string>;

/* Tek bir alana ait olan hatalar o alanın altında yazar. Genel metinleri isteği yapana seslenir; burada kişi başkasıdır. */
const FIELD_ERRORS: Partial<Record<ApiErrorCode, [field: string, text: string]>> = {
  COMMUNITY_SLUG_TAKEN: ["slug", ERROR_TEXT.COMMUNITY_SLUG_TAKEN],
  USER_NOT_FOUND: ["email", "Bu e-postayla açılmış bir hesap yok. Kişi önce hesap açmalı."],
  EMAIL_NOT_VERIFIED: ["email", "Bu kişi e-posta adresini henüz doğrulamamış. Doğruladıktan sonra yönetici yapabilirsin."],
  MEMBERSHIP_ALREADY_ADMIN: ["email", "Bu kişi zaten bu topluluğun yöneticisi."],
};

/** Sunucunun reddettiği alanlar; hata bir alana ait değilse boş */
function fieldErrorsOf(e: unknown): FormErrors {
  if (!isApiError(e)) return {};
  const own = FIELD_ERRORS[e.code];
  if (own) return { [own[0]]: own[1] };
  if (e.code !== "VALIDATION_ERROR") return {};
  const nameOf = (field: string) => (field === "adminEmail" ? "email" : field);
  return Object.fromEntries(e.details.map((d) => [nameOf(d.field), "Bu alan kabul edilmedi. Yazdığını kontrol et."]));
}

/*
  Formun gönderilmesi: sürerken alanlar kilitlidir ve odak düşer; kilit açılınca kabul edilmeyen alana,
  yoksa kalınan alana dönülür. Bir alana ait hata yalnızca o alanda yazar.
*/
function useForm(send: () => Promise<void>) {
  const form = useRef<HTMLFormElement>(null);
  const focused = useRef<Element>(null);
  const rejected = useRef<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const { busy, error, start } = useAction(async () => {
    try {
      await send();
    } catch (e) {
      const fields = fieldErrorsOf(e);
      rejected.current = Object.keys(fields);
      setErrors(fields);
      if (!rejected.current.length) throw e;
    }
  });
  useEffect(() => {
    if (busy) return;
    if (rejected.current.length) focusFirst(form.current, rejected.current);
    else if (document.activeElement === document.body && focused.current instanceof HTMLElement)
      focused.current.focus({ preventScroll: true });
    rejected.current = [];
    focused.current = null;
  }, [busy]);
  /** `found`: alan adına göre hatalar, formdaki sırayla; boş metin hata değildir */
  const submit = (found: FormErrors) => {
    const bad = Object.keys(found).filter((k) => found[k]);
    setErrors(found);
    if (bad.length) return focusFirst(form.current, bad);
    focused.current = document.activeElement;
    void start();
  };
  const clear = (...fields: string[]) =>
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !fields.includes(k))));
  return { form, busy, error, errors, submit, clear };
}

export function LiveNewCommunity() {
  return <NewCommunityForm onOpen={openCommunity} />;
}

/* Tasarım incelemesi: örnek veri. `?talep=` ile bir talepten doldurulur. */
export function NewCommunity() {
  const { requests, setCommunities, setRequests } = usePlatform();
  const id = useSearchParams().get("talep");
  const request = requests.find((r) => r.id === id);
  const open = async ({ adminEmail, ...input }: NewCommunityInput) => {
    const community: PlatformCommunity = {
      ...input,
      id: newId(),
      isActive: true,
      admins: [sampleAdmin(request?.fullName ?? adminEmail)],
    };
    setCommunities((list) => [...list, community]);
    if (request) setRequests((list) => list.map((r) => (r.id === request.id ? { ...r, status: "OPENED" } : r)));
    return community;
  };
  return <NewCommunityForm key={id} request={request} onOpen={open} />;
}

/* Platformun atadığı yönetici bütün izinlerle başlar */
const sampleAdmin = (fullName: string): PlatformAdmin => ({
  id: newId(),
  fullName,
  permissions: PERMISSIONS.map(({ key }) => ({ permission: key, source: "PLATFORM" })),
});

/* Topluluk aç: topluluk ve ilk yöneticisi birlikte oluşur. */
function NewCommunityForm({
  request,
  onOpen,
}: {
  request?: OpeningRequest;
  /** Başarısızsa ApiError fırlatır */
  onOpen: (input: NewCommunityInput) => Promise<PlatformCommunity>;
}) {
  const router = useRouter();
  const slugOf = (name: string) => toSlug(name).slice(0, SLUG_MAX_LENGTH).replace(/-$/, "");
  const empty = {
    name: request?.community ?? "",
    slug: request ? slugOf(request.community) : "",
    city: institution.city,
    category: (request?.category ?? "") as Category | "",
    shortDescription: request?.about ?? "",
    email: request?.email ?? "",
  };
  const [v, setV] = useState(empty);
  const [ownSlug, setOwnSlug] = useState(false);
  const { form, busy, error, errors, submit, clear } = useForm(async () => {
    const { id } = await onOpen({
      name: v.name.trim(),
      slug: v.slug,
      city: v.city,
      category: v.category as Category,
      shortDescription: v.shortDescription.trim(),
      adminEmail: v.email.trim(),
    });
    // Next bu sayfayı gizli tutar; dönünce açılmış topluluğun bilgileri formda durmasın.
    setV(empty);
    setOwnSlug(false);
    router.push(`/platform/${id}`);
  });

  const set = (patch: Partial<typeof v>) => {
    setV((s) => ({ ...s, ...patch }));
    clear(...Object.keys(patch));
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submit({
      name: v.name.trim() ? "" : "Topluluğun adını yaz.",
      slug: slugError(v.slug),
      category: v.category ? "" : "Kategori seç.",
      shortDescription: shortDescriptionError(v.shortDescription.trim()),
      email: emailError(v.email.trim()),
    });
  };

  return (
    <>
      <PageHead title="Topluluk aç" back={request && { href: "/platform/talepler", label: "Taleplere dön" }} />
      {request && <p className="mb-6 text-ink-2">Bilgiler {request.fullName} adlı kişinin talebinden geldi.</p>}
      <Split
        side={
          <Panel title="Açılınca ne olur">
            <ul className="list-disc space-y-2 pl-5 text-ink-2">
              <li>Topluluk hemen aktif olur ve listede görünür.</li>
              <li>İlk yönetici bütün izinlerle başlar, sayfayı kendisi tamamlar.</li>
              <li>Adı ve adresi sonradan yalnızca buradan değişir.</li>
            </ul>
          </Panel>
        }
      >
        <Panel>
          <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit}>
            <fieldset disabled={busy} className="min-w-0 space-y-6">
              <TextField
                name="name"
                label="Ad"
                maxLength={120}
                value={v.name}
                error={errors.name}
                onChange={(e) =>
                  set(ownSlug ? { name: e.target.value } : { name: e.target.value, slug: slugOf(e.target.value) })
                }
              />
              <TextField
                name="slug"
                label="Adres"
                hint={`Sayfanın adresi: /k/${v.slug || "…"}`}
                maxLength={SLUG_MAX_LENGTH}
                value={v.slug}
                error={errors.slug}
                onChange={(e) => {
                  setOwnSlug(true);
                  set({ slug: e.target.value });
                }}
              />
              <SelectField
                name="city"
                label="Şehir"
                value={v.city}
                onChange={(e) => set({ city: e.target.value as City })}
                wrap="sm:max-w-xs"
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </SelectField>
              <SelectField
                name="category"
                label="Kategori"
                value={v.category}
                error={errors.category}
                onChange={(e) => set({ category: e.target.value as Category })}
                wrap="sm:max-w-xs"
              >
                <option value="" disabled>
                  Seç
                </option>
                {Object.keys(categoryTint).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </SelectField>
              <TextArea
                name="shortDescription"
                label="Kısa tanıtım"
                rows={2}
                maxLength={SHORT_DESCRIPTION_MAX_LENGTH}
                value={v.shortDescription}
                error={errors.shortDescription}
                onChange={(e) => set({ shortDescription: e.target.value })}
              />
              <TextField
                name="email"
                type="email"
                label="İlk yöneticinin e-postası"
                hint="E-postası doğrulanmış bir Toplulukça hesabı olmalı. Bütün izinlerle başlar."
                maxLength={254}
                value={v.email}
                error={errors.email}
                onChange={(e) => set({ email: e.target.value })}
              />
              <div className="border-t border-line pt-6">
                <button type="submit" aria-busy={busy} className={btn("main")}>
                  {busy ? "Gönderiliyor…" : "Topluluğu aç"}
                </button>
                <ActionError error={error} />
              </div>
            </fieldset>
          </form>
        </Panel>
      </Split>
    </>
  );
}

/** Hepsi topluluğun son hâlini döner; başarısızsa ApiError fırlatır */
type DetailActions = {
  change: (changes: CommunityChanges) => Promise<PlatformCommunity>;
  addAdmin: (email: string) => Promise<PlatformCommunity>;
  removeAdmin: (admin: PlatformAdmin) => Promise<PlatformCommunity>;
  revoke: (admin: PlatformAdmin, permission: Permission) => Promise<PlatformCommunity>;
};

const BACK = { href: "/platform", label: "Topluluklara dön" };

export function LiveCommunityDetail({ id }: { id: string }) {
  const { data, error, retry, reload, update } = useLoad(id, loadCommunity, { keep: true });
  if (isApiError(error, "NOT_FOUND")) return <PageHead title="Bu topluluğu bulamadık" back={BACK} />;
  if (!data)
    return (
      <>
        <PageHead title="Topluluk" back={BACK} />
        {error ? <LoadFailed error={error} onRetry={retry} /> : <Skeletons label="Topluluk yükleniyor" />}
      </>
    );

  const show = (fresh: PlatformCommunity) => {
    update(() => fresh);
    return fresh;
  };
  /* Yöneticiler bu sırada değişmiş olabilir: ret gelince liste tazelenir. İstenen zaten olmuşsa hata değildir. */
  const onAdmins = async (run: Promise<PlatformCommunity>, done: (c: PlatformCommunity) => boolean = () => false) => {
    try {
      return show(await run);
    } catch (e) {
      const fresh = await reload().catch(() => null);
      if (fresh && isApiError(e, "NOT_FOUND") && done(fresh)) return fresh;
      throw e;
    }
  };
  const find = (c: PlatformCommunity, admin: PlatformAdmin) => c.admins.find((a) => a.id === admin.id);

  return (
    <Detail
      key={id}
      community={data}
      failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined}
      actions={{
        change: async (changes) => show(await changeCommunity(id, changes)),
        addAdmin: (email) => onAdmins(addAdmin(id, email)),
        removeAdmin: (admin) => onAdmins(removeAdmin(id, admin.id), (c) => !find(c, admin)),
        revoke: (admin, permission) =>
          onAdmins(
            revokePermission(id, admin.id, permission),
            (c) => !find(c, admin)?.permissions.some((p) => p.permission === permission),
          ),
      }}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function CommunityDetail({ id }: { id: string }) {
  const { communities, setCommunities } = usePlatform();
  const community = communities.find((c) => c.id === id);
  if (!community) return <PageHead title="Bu topluluğu bulamadık" back={BACK} />;
  const change = async (patch: Partial<PlatformCommunity>) => {
    setCommunities((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    return { ...community, ...patch };
  };
  return (
    <Detail
      key={id}
      community={community}
      actions={{
        change,
        addAdmin: (email) => change({ admins: [...community.admins, sampleAdmin(email)] }),
        removeAdmin: (admin) => change({ admins: community.admins.filter((a) => a.id !== admin.id) }),
        revoke: (admin, permission) =>
          change({
            admins: community.admins
              .map((a) =>
                a.id === admin.id ? { ...a, permissions: a.permissions.filter((p) => p.permission !== permission) } : a,
              )
              .filter((a) => a.permissions.length),
          }),
      }}
    />
  );
}

function Detail({
  community,
  failed,
  actions,
}: {
  community: PlatformCommunity;
  /** Sayfaya dönünce bilgiler yenilenemediyse üstte durur */
  failed?: ReactNode;
  actions: DetailActions;
}) {
  const top = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useNotice();
  /* Basılan düğme ekrandan kalkar; klavye ve ekran okuyucu sayfanın başına düşmesin. */
  const done = (text: string) => {
    setNotice(text);
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  };
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PageHead title={community.name} back={BACK} />
      {notice}
      {failed && <div className="mb-6">{failed}</div>}
      <Split
        side={
          <>
            <Status community={community} actions={actions} onDone={done} />
            <Panel title="Bilgiler">
              <Facts
                items={[
                  ["Şehir", community.city],
                  ["Kategori", community.category],
                  ["Yönetici", community.admins.length],
                ]}
              />
            </Panel>
          </>
        }
      >
        <div className="grid gap-6">
          <NameForm community={community} actions={actions} onDone={done} />
          <Panel title="Yöneticiler">
            <ul className="divide-y divide-line-2">
              {community.admins.map((a) => (
                <AdminRow key={a.id} admin={a} admins={community.admins} actions={actions} onDone={done} />
              ))}
            </ul>
            <AddAdmin community={community} actions={actions} onDone={done} />
          </Panel>
        </div>
      </Split>
    </div>
  );
}

type PartProps = { community: PlatformCommunity; actions: DetailActions; onDone: (text: string) => void };

function Status({ community, actions, onDone }: PartProps) {
  const { isActive } = community;
  const [asking, setAsking] = useState(false);
  const { busy, error, start, clearError } = useAction(async () => {
    await actions.change({ isActive: !isActive });
    setAsking(false);
    onDone(isActive ? "Topluluk pasif yapıldı." : "Topluluk yeniden aktif.");
  });
  return (
    <Panel title={isActive ? "Durum: aktif" : "Durum: pasif"}>
      <p className="mb-4 text-ink-2">
        {isActive
          ? "Sayfası ve etkinlikleri sitede görünüyor."
          : "Sayfası sitede görünmüyor. Yöneticileri paneli kullanmaya devam eder."}
      </p>
      {asking ? (
        <Confirm
          question={isActive ? "Topluluk pasif yapılsın mı?" : "Topluluk yeniden aktif yapılsın mı?"}
          detail={
            isActive
              ? "Sayfası sitede görünmez olur. İstediğin zaman yeniden aktif yapabilirsin."
              : "Sayfası ve etkinlikleri sitede yeniden herkese görünür."
          }
          yes={isActive ? "Pasif yap" : "Aktif yap"}
          busy={busy}
          onNo={() => {
            clearError();
            setAsking(false);
          }}
          onYes={start}
        />
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={btn()}>
          {isActive ? "Pasif yap" : "Aktif yap"}
        </button>
      )}
      <ActionError error={error} />
    </Panel>
  );
}

function NameForm({ community, actions, onDone }: PartProps) {
  // Düzenlemenin başladığı hâl: yalnızca buna göre değişen alan gönderilir.
  const [saved, setSaved] = useState({ name: community.name, slug: community.slug });
  const [name, setName] = useState(community.name);
  const [slug, setSlug] = useState(community.slug);
  const dirty = name !== saved.name || slug !== saved.slug;
  const show = (c: PlatformCommunity) => {
    setSaved({ name: c.name, slug: c.slug });
    setName(c.name);
    setSlug(c.slug);
  };
  // Bilgiler yeniden okunabilir. Yarım kalan düzenleme varsa üstüne yazılmaz.
  if (!dirty && (community.name !== saved.name || community.slug !== saved.slug)) show(community);

  const { form, busy, error, errors, submit, clear } = useForm(async () => {
    const next = name.trim();
    show(
      await actions.change({
        ...(next !== saved.name && { name: next }),
        ...(slug !== saved.slug && { slug }),
      }),
    );
    onDone("Değişiklikler kaydedildi.");
  });
  return (
    <Panel title="Ad ve adres">
      <form
        ref={form}
        noValidate
        data-endpoint=""
        onSubmit={(e) => {
          e.preventDefault();
          submit({ name: name.trim() ? "" : "Topluluğun adını yaz.", slug: slugError(slug) });
        }}
      >
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          <TextField
            name="name"
            label="Ad"
            maxLength={120}
            value={name}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              clear("name");
            }}
          />
          <TextField
            name="slug"
            label="Adres"
            hint={slug !== saved.slug ? "Paylaşılmış eski bağlantılar çalışmaz olur." : `Sayfanın adresi: /k/${slug}`}
            maxLength={SLUG_MAX_LENGTH}
            value={slug}
            error={errors.slug}
            onChange={(e) => {
              setSlug(e.target.value);
              clear("slug");
            }}
          />
          <div>
            <button type="submit" disabled={!dirty} aria-busy={busy} className={btn("main")}>
              {busy ? "Gönderiliyor…" : "Kaydet"}
            </button>
            <ActionError error={error} />
          </div>
        </fieldset>
      </form>
    </Panel>
  );
}

function AddAdmin({ community, actions, onDone }: PartProps) {
  const [email, setEmail] = useState("");
  const { form, busy, error, errors, submit, clear } = useForm(async () => {
    const before = new Set(community.admins.map((a) => a.id));
    const fresh = await actions.addAdmin(email.trim());
    const added = fresh.admins.filter((a) => !before.has(a.id));
    // Bu sırada başkası da eklenmişse hangisi olduğu bilinmez; yazılan adres söylenir.
    onDone(`${added.length === 1 ? added[0].fullName : email.trim()} yönetici oldu.`);
    setEmail("");
  });
  return (
    <form
      ref={form}
      noValidate
      data-endpoint=""
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit({ email: emailError(email.trim()) });
      }}
    >
      <fieldset disabled={busy} className="flex min-w-0 flex-wrap items-start gap-3">
        <TextField
          name="email"
          type="email"
          label="Yeni yöneticinin e-postası"
          hint="E-postası doğrulanmış bir Toplulukça hesabı olmalı. Bütün izinlerle başlar."
          maxLength={254}
          value={email}
          error={errors.email}
          wrap="min-w-60 flex-1"
          onChange={(e) => {
            setEmail(e.target.value);
            clear("email");
          }}
        />
        <button type="submit" aria-busy={busy} className={cx(btn(), "mt-6.5 h-11")}>
          {busy ? "Gönderiliyor…" : "Yönetici ekle"}
        </button>
      </fieldset>
      <ActionError error={error} />
    </form>
  );
}

const labelOf = (permission: Permission) => PERMISSIONS.find((p) => p.key === permission)?.label ?? permission;

/* Bir yönetici: adı, izinleri ve geri alma. İzni burada yalnızca geri almak mümkündür; vermek topluluğun işidir. */
function AdminRow({
  admin,
  admins,
  actions,
  onDone,
}: Omit<PartProps, "community"> & { admin: PlatformAdmin; admins: PlatformAdmin[] }) {
  // Onay bekleyen işlem: yöneticiliğin tamamı ya da tek bir izin
  const [asking, setAsking] = useState<"all" | Permission | null>(null);
  const [open, setOpen] = useState(false);
  const block = removeBlock(admins, admin);
  const { busy, error, start, clearError } = useAction(async () => {
    const fresh = await (asking === "all" ? actions.removeAdmin(admin) : actions.revoke(admin, asking!));
    setAsking(null);
    onDone(
      !fresh.admins.some((a) => a.id === admin.id)
        ? `${admin.fullName} artık yönetici değil, üye olarak kaldı.`
        : `${admin.fullName} için “${labelOf(asking as Permission)}” izni geri alındı.`,
    );
  });
  const ask = (what: typeof asking) => {
    if (busy) return;
    clearError();
    setAsking(what);
  };
  const confirm = (question: string, detail: string, yes: string) => (
    <div className="py-2">
      <Confirm question={question} detail={detail} yes={yes} busy={busy} onNo={() => ask(null)} onYes={start} />
      <ActionError
        error={error}
        text={
          isApiError(error, "PERMISSION_NOT_GRANTABLE")
            ? "İzinler bu sırada değişmiş, bunu artık topluluğun yöneticisi geri alabilir. Listeyi güncelledik."
            : undefined
        }
      />
    </div>
  );

  return (
    <li className="py-1.5">
      {asking === "all" ? (
        confirm(`${admin.fullName} yöneticilikten çıkarılsın mı?`, "Üye olarak kalır.", "Yöneticiliği al")
      ) : (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4">
          <span className="flex min-w-0 items-center gap-3 font-medium wrap-anywhere">
            <Avatar name={admin.fullName} />
            {admin.fullName}
          </span>
          <span className="flex flex-wrap items-center gap-x-4">
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={btn("quiet")}>
              İzinler ({admin.permissions.length})<span className="sr-only">: {admin.fullName}</span>
            </button>
            {block ? (
              <span className="text-sm text-muted">{block}</span>
            ) : (
              <button type="button" onClick={() => ask("all")} className={btn("quiet")}>
                Yöneticiliği al<span className="sr-only">: {admin.fullName}</span>
              </button>
            )}
          </span>
        </div>
      )}
      {open && asking !== "all" && (
        <ul className="mb-2 divide-y divide-line-2 sm:pl-12">
          {admin.permissions.map(({ permission }) => {
            const reason = revokeBlock(admins, admin, permission);
            if (asking === permission)
              return (
                <li key={permission}>
                  {confirm(
                    `${admin.fullName} için “${labelOf(permission)}” izni geri alınsın mı?`,
                    admin.permissions.length === 1
                      ? "Son izni bu. Yöneticilikten çıkar, üye olarak kalır."
                      : "Diğer izinleri kalır. Bu izni yeniden topluluğun yönetici atayabilen bir yöneticisi verebilir.",
                    "İzni geri al",
                  )}
                </li>
              );
            return (
              <li key={permission} className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 text-sm">
                {labelOf(permission)}
                {reason ? (
                  <span className="text-muted">{reason}</span>
                ) : (
                  <button type="button" onClick={() => ask(permission)} className={btn("quiet")}>
                    Geri al<span className="sr-only">: {admin.fullName}, {labelOf(permission)}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/* /topluluk-ac penceresinden gelen talepler. Backend planında ucu yok; eklenmesi konuşulacak. */
export function Requests() {
  const { requests, setRequests } = usePlatform();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const pending = requests
    .filter((r) => r.status === "PENDING")
    .sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  return (
    <>
      <PageHead title="Açılma talepleri" />
      {notice}
      {!pending.length && <Empty>Bekleyen talep yok.</Empty>}
      <div className="grid gap-4">
        {pending.map((r, i) => (
          <details key={r.id} open={i === 0} className="group rounded-2xl bg-surface px-5 sm:px-7">
            <summary className="flex min-h-16 list-none flex-wrap items-center justify-between gap-x-4 py-2 [&::-webkit-details-marker]:hidden">
              <span className="font-medium underline decoration-field underline-offset-4 group-hover:decoration-ink">
                {r.community}
              </span>
              <span className="text-sm text-muted">
                {r.fullName}, {shortDate(r.requestedAt)}
              </span>
            </summary>
            <div className="pt-1 pb-7">
              <dl className="grid max-w-3xl gap-x-6 gap-y-2.5 sm:grid-cols-[11rem_1fr]">
                {[
                  ["Ne yapıyor", r.about],
                  ["Planlanan etkinlikler", r.plans],
                  ["Kategori", r.category],
                  ["Üye sayısı", String(r.members)],
                  ["Okul", r.school],
                  ["Okulda resmî kayıt", r.official],
                  ["Danışman", r.advisor],
                  ["Talep eden", `${r.fullName}, ${r.role}`],
                  ["E-posta", r.email],
                ].map(([k, value]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-2 max-sm:mt-2">{k}</dt>
                    <dd className="wrap-anywhere">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6">
                {rejecting === r.id ? (
                  <Confirm
                    question="Talep reddedilsin mi?"
                    detail="Geri alınamaz. Sonuç talep edene e-postayla gider."
                    yes="Reddet"
                    onNo={() => setRejecting(null)}
                    onYes={() => {
                      setRequests((list) => list.map((x) => (x.id === r.id ? { ...x, status: "REJECTED" } : x)));
                      setRejecting(null);
                      setNotice(`${r.community} talebi reddedildi.`);
                    }}
                  />
                ) : (
                  <div className="flex gap-3">
                    <Link href={`/platform/yeni?talep=${r.id}`} className={btn("main")}>
                      Topluluğu aç
                    </Link>
                    <button type="button" onClick={() => setRejecting(r.id)} className={btn()}>
                      Reddet
                    </button>
                  </div>
                )}
              </div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
