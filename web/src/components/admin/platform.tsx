"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { institution } from "@/config/institution";
import { EMAIL, SHORT_DESCRIPTION_MAX_LENGTH, shortDate, toSlug } from "@/lib/admin";
import type { OpeningRequest, PlatformCommunity } from "@/lib/admin-types";
import { CITIES, type City } from "@/lib/cities";
import type { Category } from "@/lib/types";
import { categoryTint, cx } from "../ui";
import { newId, usePlatform } from "./store";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  PageHead,
  Panel,
  Search,
  SelectField,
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

/*
  Platform yöneticisi (plan 7.10). Başvuru cevapları, üye ve katılımcı listeleri burada hiç yoktur:
  bu rol toplulukların özel verisine erişim vermez (plan 3.1).
*/
export function CommunityList() {
  const { communities, requests } = usePlatform();
  const waiting = requests.filter((x) => x.status === "PENDING");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "active" | "passive">("all");
  const of = (s: typeof show) => communities.filter((c) => s === "all" || c.isActive === (s === "active"));
  const list = of(show)
    .filter((c) => matches(`${c.name} ${c.slug}`, q))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  return (
    <>
      <PageHead title="Topluluklar">
        <Search label="Ad ya da adres ara" value={q} onChange={setQ} />
      </PageHead>
      <Split
        side={
          <>
            <Panel title="Toplam">
              <Facts
                items={[
                  ["Topluluk", communities.length],
                  ["Aktif", of("active").length],
                  ["Pasif", of("passive").length],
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
          onChange={setShow}
          options={[
            { value: "all", label: "Hepsi", count: communities.length },
            { value: "active", label: "Aktif", count: of("active").length },
            { value: "passive", label: "Pasif", count: of("passive").length },
          ]}
        />
        {list.length ? (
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
          </div>
        ) : (
          <p className="mt-6 rounded-2xl bg-surface px-6 py-10 text-ink-2">
            {q ? `“${q}” için topluluk bulunamadı.` : "Bu listede topluluk yok."}
          </p>
        )}
      </Split>
    </>
  );
}

const slugError = (slug: string, others: PlatformCommunity[]) => {
  if (!slug) return "Adresi yaz.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "Yalnızca küçük harf, rakam ve kısa çizgi kullan. Örnek: robotik";
  return others.some((c) => c.slug === slug) ? "Bu adres başka bir toplulukta kullanılıyor." : "";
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

/* Topluluk aç: topluluk ve ilk yöneticisi birlikte oluşur. `?talep=` ile bir talepten doldurulur. */
export function NewCommunity() {
  const { requests } = usePlatform();
  const id = useSearchParams().get("talep");
  return <NewCommunityForm key={id} request={requests.find((r) => r.id === id)} />;
}

function NewCommunityForm({ request }: { request?: OpeningRequest }) {
  const { communities, setCommunities, setRequests } = usePlatform();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [v, setV] = useState({
    name: request?.community ?? "",
    slug: request ? toSlug(request.community) : "",
    city: institution.city,
    category: (request?.category ?? "") as Category | "",
    shortDescription: request?.about ?? "",
    email: request?.email ?? "",
  });
  const [ownSlug, setOwnSlug] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof v, string>>>({});

  const set = (patch: Partial<typeof v>) => {
    setV((s) => ({ ...s, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      name: v.name.trim() ? "" : "Topluluğun adını yaz.",
      slug: slugError(v.slug, communities),
      category: v.category ? "" : "Kategori seç.",
      shortDescription: shortDescriptionError(v.shortDescription.trim()),
      email: emailError(v.email.trim()),
    };
    setErrors(next);
    const bad = (Object.keys(next) as (keyof typeof next)[]).filter((k) => next[k]);
    if (bad.length) return focusFirst(form.current, bad);
    const id = newId();
    setCommunities((list) => [
      ...list,
      {
        id,
        name: v.name.trim(),
        slug: v.slug,
        city: v.city,
        category: v.category as Category,
        shortDescription: v.shortDescription.trim(),
        isActive: true,
        admins: [{ id: newId(), fullName: request?.fullName ?? v.email.trim() }],
      },
    ]);
    if (request) setRequests((list) => list.map((r) => (r.id === request.id ? { ...r, status: "OPENED" } : r)));
    router.push(`/platform/${id}`);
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
          <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit} className="space-y-6">
            <TextField
              name="name"
              label="Ad"
              maxLength={120}
              value={v.name}
              error={errors.name}
              onChange={(e) =>
                set(ownSlug ? { name: e.target.value } : { name: e.target.value, slug: toSlug(e.target.value) })
              }
            />
            <TextField
              name="slug"
              label="Adres"
              hint={`Sayfanın adresi: /k/${v.slug || "…"}`}
              maxLength={80}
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
              hint="Toplulukça hesabı olmalı. Bütün izinlerle başlar."
              maxLength={254}
              value={v.email}
              error={errors.email}
              onChange={(e) => set({ email: e.target.value })}
            />
            <div className="border-t border-line pt-6">
              <button type="submit" className={btn("main")}>
                Topluluğu aç
              </button>
            </div>
          </form>
        </Panel>
      </Split>
    </>
  );
}

export function CommunityDetail({ id }: { id: string }) {
  const { communities } = usePlatform();
  const community = communities.find((c) => c.id === id);
  if (!community)
    return <PageHead title="Bu topluluğu bulamadık" back={{ href: "/platform", label: "Topluluklara dön" }} />;
  return <Detail key={id} community={community} />;
}

function Detail({ community }: { community: PlatformCommunity }) {
  const { communities, setCommunities } = usePlatform();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(community.name);
  const [slug, setSlug] = useState(community.slug);
  const [errors, setErrors] = useState<{ name?: string; slug?: string }>({});
  const [email, setEmail] = useState("");
  const [emailBad, setEmailBad] = useState("");
  // Onay bekleyen işlem: yöneticinin kimliği ya da "passive"
  const [asking, setAsking] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();

  const change = (patch: Partial<PlatformCommunity>, done: string) => {
    setCommunities((list) => list.map((c) => (c.id === community.id ? { ...c, ...patch } : c)));
    setAsking(null);
    setNotice(done);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHead title={community.name} back={{ href: "/platform", label: "Topluluklara dön" }} />
      {notice}
      <Split
        side={
          <>
            <Panel title={community.isActive ? "Durum: aktif" : "Durum: pasif"}>
              <p className="mb-4 text-ink-2">
                {community.isActive
                  ? "Sayfası ve etkinlikleri sitede görünüyor."
                  : "Sayfası sitede görünmüyor. Yöneticileri paneli kullanmaya devam eder."}
              </p>
              {asking === "passive" ? (
                <Confirm
                  question="Topluluk pasif yapılsın mı?"
                  detail="Sayfası sitede görünmez olur. İstediğin zaman yeniden aktif yapabilirsin."
                  yes="Pasif yap"
                  onNo={() => setAsking(null)}
                  onYes={() => change({ isActive: false }, "Topluluk pasif yapıldı.")}
                />
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    community.isActive ? setAsking("passive") : change({ isActive: true }, "Topluluk yeniden aktif.")
                  }
                  className={btn()}
                >
                  {community.isActive ? "Pasif yap" : "Aktif yap"}
                </button>
              )}
            </Panel>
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
          <Panel title="Ad ve adres">
            <form
              ref={form}
              noValidate
              data-endpoint=""
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                const next = {
                  name: name.trim() ? "" : "Topluluğun adını yaz.",
                  slug: slugError(
                    slug,
                    communities.filter((c) => c.id !== community.id),
                  ),
                };
                setErrors(next);
                if (next.name || next.slug) return focusFirst(form.current, [next.name ? "name" : "slug"]);
                change({ name: name.trim(), slug }, "Değişiklikler kaydedildi.");
              }}
            >
              <TextField
                name="name"
                label="Ad"
                maxLength={120}
                value={name}
                error={errors.name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField
                name="slug"
                label="Adres"
                hint={
                  slug !== community.slug
                    ? "Paylaşılmış eski bağlantılar çalışmaz olur."
                    : `Sayfanın adresi: /k/${slug}`
                }
                maxLength={80}
                value={slug}
                error={errors.slug}
                onChange={(e) => setSlug(e.target.value)}
              />
              <button
                type="submit"
                disabled={name === community.name && slug === community.slug}
                className={btn("main")}
              >
                Kaydet
              </button>
            </form>
          </Panel>

          <Panel title="Yöneticiler">
            <ul className="divide-y divide-line-2">
              {community.admins.map((a) => (
                <li key={a.id} className="py-1.5">
                  {asking === a.id ? (
                    <div className="py-2">
                      <Confirm
                        question={`${a.fullName} yöneticilikten çıkarılsın mı?`}
                        detail="Üye olarak kalır."
                        yes="Yöneticiliği al"
                        onNo={() => setAsking(null)}
                        onYes={() =>
                          change(
                            { admins: community.admins.filter((x) => x.id !== a.id) },
                            `${a.fullName} artık yönetici değil.`,
                          )
                        }
                      />
                    </div>
                  ) : (
                    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4">
                      <span className="flex min-w-0 items-center gap-3 font-medium wrap-anywhere">
                        <Avatar name={a.fullName} />
                        {a.fullName}
                      </span>
                      {community.admins.length > 1 ? (
                        <button type="button" onClick={() => setAsking(a.id)} className={btn("quiet")}>
                          Yöneticiliği al<span className="sr-only">: {a.fullName}</span>
                        </button>
                      ) : (
                        <span className="text-sm text-muted">Tek yönetici, çıkarılamaz</span>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <form
              noValidate
              data-endpoint=""
              className="mt-5 flex flex-wrap items-start gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const address = email.trim();
                const bad = emailError(address);
                setEmailBad(bad);
                if (bad) return focusFirst(e.currentTarget, ["email"]);
                change(
                  { admins: [...community.admins, { id: newId(), fullName: address }] },
                  `${address} yönetici oldu.`,
                );
                setEmail("");
              }}
            >
              <TextField
                name="email"
                type="email"
                label="Yeni yöneticinin e-postası"
                hint="Toplulukça hesabı olmalı. Bütün izinlerle başlar."
                maxLength={254}
                value={email}
                error={emailBad}
                wrap="min-w-60 flex-1"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailBad("");
                }}
              />
              <button type="submit" className={cx(btn(), "mt-6.5 h-11")}>
                Yönetici ekle
              </button>
            </form>
          </Panel>
        </div>
      </Split>
    </>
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
