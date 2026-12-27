"use client";

import { useEffect, useRef, useState } from "react";
import { AttendanceArt, DiscoverArt, StudentArt, WorkshopArt } from "./community-art";
import { CommunityContact } from "./community-contact";
import { FeatureTour } from "./feature-tour";
import { CommunityRequestDialog, EMPTY_REQUEST, askedOnly, type RequestValues } from "./community-request-dialog";
import { buttonClass } from "./ui";
import { WaveBand, WaveHero } from "./wave";
import { COMMUNITY_REQUESTS } from "@/config/pilot";

const AUDIENCES = [
  { name: "Öğrenci toplulukları", art: StudentArt, text: "Dönem başı yüzlerce başvuruyu tek listede karara bağla." },
  { name: "Teknoloji toplulukları", art: WorkshopArt, text: "Atölye kontenjanı dolduğu anda kayıt kendiliğinden kapansın." },
  { name: "Gönüllülük toplulukları", art: AttendanceArt, text: "Kimin gerçekten geldiğini yoklamayla takip et." },
  { name: "Yeni kurulan topluluklar", art: DiscoverArt, text: "Kampüse yeni gelenler seni keşfet sayfasından bulsun." },
];

const START = [
  COMMUNITY_REQUESTS
    ? { title: "Talep oluştur", text: "Topluluğunu, okulunu ve topluluktaki görevini anlatan soruları cevapla." }
    : { title: "Bize yaz", text: "Topluluğunu ve ilk yöneticisini anlatan kısa bir e-posta gönder." },
  { title: "Alanın açılır", text: "Platform ekibi topluluğunun alanını açar ve ilk yöneticisini atar." },
  { title: "İlk etkinliğini yayımla", text: "Sayfanı tamamla, bir duyuru ve bir etkinlik paylaş, başvuruları almaya başla." },
];

const FAQ = [
  {
    q: "Toplulukça ücretli mi?",
    a: "Toplulukça açık kaynak bir proje. Pilot döneminde topluluklardan ücret alınmıyor; sonraki kullanım koşulları pilot bittiğinde paylaşılacak.",
  },
  {
    q: "Başka bir topluluğun yöneticisi bizim üyelerimizi görebilir mi?",
    a: "Hayır. Her yönetici yalnızca kendi topluluğunun başvurularını, üyelerini ve katılım listelerini görür.",
  },
  {
    q: "Üyelerin hesap açması gerekiyor mu?",
    a: "Topluluk sayfanı ve herkese açık etkinliklerini herkes hesapsız görür. Başvurmak ve etkinliğe kaydolmak için hesap gerekir.",
  },
  {
    q: "Mobil uygulama var mı?",
    a: "İlk sürüm tarayıcıda çalışır ve telefonda da rahat kullanılır. Mobil uygulama pilot sonrasında gelecek.",
  },
  {
    q: "Aidat ya da bilet ücreti alabilir miyim?",
    a: "İlk sürümde ödeme alma yok. Toplulukça şimdilik başvuru, duyuru ve etkinlik işlerine odaklanıyor.",
  },
];

const heading = "text-3xl leading-tight font-semibold sm:text-4xl";

/* Topluluk açma tanıtımı: kimler için, neler yapılır, nasıl başlanır. Pilotta form yerine iletişim adresi gösterilir (config/pilot.ts). */
export function OpenCommunityView() {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState(EMPTY_REQUEST);
  const [sent, setSent] = useState<RequestValues | null>(null);

  return (
    <main>
      <WaveHero>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-semibold sm:text-5xl">
          Başvuruları, duyuruları ve etkinlikleri tablolardan kurtar
        </h1>
        <p className="mt-5 max-w-[50ch] text-lg text-ink-2 sm:text-xl">
          Toplulukça, öğrenci topluluklarının günlük işini tek sayfada toplar. Üyelerin de neye
          başvurduğunu ve nereye kaydolduğunu tek yerden görür.
        </p>
        {sent && <SentNote community={sent.community.trim()} email={sent.email.trim()} />}
        <div className="mt-8 flex flex-wrap gap-2.5">
          {!COMMUNITY_REQUESTS && (
            <a href="#iletisim" className={buttonClass("primary")}>
              Bizimle iletişime geç
            </a>
          )}
          {COMMUNITY_REQUESTS && !sent && (
            <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
              Topluluk açma talebi oluştur
            </button>
          )}
          <a href="#ozellikler" className={buttonClass("outline")}>
            Neler yapabildiğine bak
          </a>
        </div>
      </WaveHero>

      <section className="mx-auto max-w-6xl px-5">
        <h2 className={heading}>Kimler kullanabilir</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map((a) => (
            <li key={a.name} className="rounded-2xl border border-line p-5 text-center">
              <a.art className="mx-auto h-22 w-28" />
              <h3 className="mt-4 text-lg leading-tight font-semibold">{a.name}</h3>
              <p className="mt-1.5 text-ink-2">{a.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <FeatureTour headingClass={heading} />

      <div className="tour-off:mt-11">
        <WaveBand>
          <section>
            <h2 className={heading}>Nasıl başlarsın</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {START.map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-surface p-6.5">
                  <span
                    aria-hidden
                    className="grid size-11 place-items-center rounded-full bg-berry font-display text-xl font-semibold text-on-accent"
                  >
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-xl leading-tight font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>
          {!COMMUNITY_REQUESTS && <CommunityContact />}
        </WaveBand>
      </div>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 pt-5 pb-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <h2 className={heading}>Sıkça sorulan sorular</h2>
        <div className="divide-y divide-line border-y border-line">
          {/* Ortak `name`: bir soru açılınca açık olan kapanır (tarayıcının kendi davranışı) */}
          {FAQ.map((f, i) => (
            <details key={f.q} name="sss" open={i === 0} className="group">
              <summary className="flex list-none items-center justify-between gap-4 py-4.5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg
                  viewBox="0 0 24 24"
                  className="size-5 shrink-0 fill-none stroke-berry stroke-2"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M5 12h14" />
                  <path d="M12 5v14" className="group-open:hidden" />
                </svg>
              </summary>
              <p className="max-w-prose pr-9 pb-5 text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>


      {open && (
        <CommunityRequestDialog
          values={request}
          setValues={setRequest}
          onClose={() => setOpen(false)}
          onSend={() => {
            setSent(askedOnly(request));
            setOpen(false);
          }}
        />
      )}
    </main>
  );
}

/* Talep gönderilip pencere kapanınca başlıkta, düğmenin yerinde görünür */
function SentNote({ community, email }: { community: string; email: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <div className="mt-8 max-w-xl rounded-2xl bg-surface p-5 wrap-anywhere sm:p-6">
      <h2 ref={title} tabIndex={-1} className="text-2xl leading-tight font-semibold outline-none">
        En kısa sürede sana dönüş yapacağız
      </h2>
      <p className="mt-2 text-ink-2">
        Platform ekibi “{community}” için verdiğin cevapları inceleyecek ve sonucu {email} adresine yazacak.
      </p>
      <p className="mt-3 text-sm text-muted">Önizleme: form henüz sunucuya bağlı değil, bu talep ekibe ulaşmadı.</p>
    </div>
  );
}
