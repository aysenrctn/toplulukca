/*
  ÖRNEK VERİDİR.
  Backend API hazır olana kadar sayfaları çalıştırmak için kullanılır.
  Topluluklar, etkinlikler ve kişiler uydurmadır; kişi adları kısaltılmıştır
  (ör. "Deniz A."). Gerçek kişi bilgisi eklemeyin.
  API bağlanınca bu klasör yalnızca testlerde ve geliştirmede kullanılacak.
*/

import type { Announcement, Club, Event } from "@/lib/types";

// Az ayrıntılı örnek topluluklar için kısayol
function simpleClub(c: Pick<Club, "slug" | "name" | "short" | "initials" | "tint" | "category" | "members" | "summary">): Club {
  return {
    ...c,
    about: [c.summary],
    requirement: "Açık başvuru.",
    frequency: "Haftada bir",
    room: "Öğrenci Merkezi",
    questions: [{ id: `${c.slug}-1`, text: "Bu toplulukta en çok neyle ilgilenmek istersin?" }],
    membership: "none",
  };
}

export { TODAY } from "./today";

export const clubs: Club[] = [
  {
    slug: "yazilim-bilisim",
    name: "Yazılım ve Bilişim Topluluğu",
    short: "Yazılım ve Bilişim",
    initials: "YB",
    tint: "lilac",
    category: "Teknoloji",
    members: 417,
    summary: "Haftalık atölyeler, hackathon'lar ve açık kaynak çalışmaları.",
    about: [
      "Bölümü fark etmeksizin kod yazmayı öğrenmek ya da öğrettiklerini paylaşmak isteyen herkesi bekliyoruz.",
      "Dönem boyunca her perşembe bir atölye yapıyoruz. Bahar döneminde kampüs içi bir hackathon düzenliyoruz.",
    ],
    requirement: "Bölüm ve sınıf fark etmez.",
    frequency: "Her perşembe 15:30",
    room: "Mühendislik Fakültesi, Z-12",
    questions: [
      { id: "yazilim-bilisim-1", text: "Hangi bölümde ve kaçıncı sınıftasın?" },
      { id: "yazilim-bilisim-2", text: "Daha önce kod yazdın mı? Yazdıysan hangi dille?" },
    ],
    membership: "member",
  },
  {
    slug: "robotik",
    name: "Robotik Topluluğu",
    short: "Robotik",
    initials: "RB",
    tint: "lilac",
    category: "Teknoloji",
    members: 93,
    summary: "Yarışma takımları, lehim ve Arduino atölyeleri.",
    about: [
      "TEKNOFEST ve benzeri yarışmalara takım çıkarıyoruz. Yeni üyeler önce temel elektronik atölyelerine katılıyor.",
    ],
    requirement: "Açık başvuru. Laboratuvar güvenliği eğitimi zorunlu.",
    frequency: "İki haftada bir",
    room: "Elektronik Laboratuvarı",
    questions: [
      { id: "rb-1", text: "Robotiğin hangi alanı ilgini çekiyor?" },
      { id: "rb-2", text: "Daha önce bir proje yaptın mı?" },
    ],
    membership: "admin",
  },
  {
    slug: "fotografcilik",
    name: "Fotoğrafçılık Topluluğu",
    short: "Fotoğrafçılık",
    initials: "FT",
    tint: "peach",
    category: "Sanat ve kültür",
    members: 176,
    summary: "Haftalık çekim turları ve dönem sonu sergisi.",
    about: [
      "Telefonla çekenler de, makinesi olanlar da gelebilir. Cumartesi çekim turlarında Bandırma sahilini ve limanı geziyoruz.",
      "Dönem sonunda üyelerin seçtiği fotoğraflarla Merkez Kütüphane'de sergi açıyoruz.",
    ],
    requirement: "Kontenjanlı. Başvurular yönetim kurulunca değerlendiriliyor.",
    frequency: "Cumartesi çekim turu",
    room: "Kültür Merkezi, 2. kat",
    questions: [
      { id: "fotografcilik-1", text: "Ne ile çekiyorsun: fotoğraf makinesi mi, telefon mu?" },
      { id: "fotografcilik-2", text: "En çok neyi çekmeyi seviyorsun?" },
      { id: "fotografcilik-3", text: "Dönem sonu sergisinde yer almak ister misin?" },
    ],
    membership: "pending",
    appliedAt: "2026-12-03",
  },
  {
    slug: "dagcilik",
    name: "Dağcılık ve Doğa Sporları Topluluğu",
    short: "Dağcılık ve Doğa",
    initials: "DD",
    tint: "sage",
    category: "Spor ve doğa",
    members: 263,
    summary: "Hafta sonu yürüyüşleri, kamp ve tırmanış eğitimleri.",
    about: [
      "Kapıdağ, Kuş Cenneti ve çevre parkurlarda hafta sonu yürüyüşleri yapıyoruz. Ekipman topluluk odasından ödünç alınabilir.",
    ],
    requirement: "Açık başvuru. Kamplara katılmak için temel eğitim gerekli.",
    frequency: "Hafta sonları",
    room: "Spor Salonu yanı, topluluk odası",
    questions: [
      { id: "dagcilik-1", text: "Daha önce kamp ya da doğa yürüyüşü yaptın mı?" },
      { id: "dagcilik-2", text: "Hangi doğa etkinliklerine katılmak istersin?" },
    ],
    membership: "none",
  },
  {
    slug: "denizcilik",
    name: "Denizcilik Topluluğu",
    short: "Denizcilik",
    initials: "DT",
    tint: "mint",
    category: "Denizcilik",
    members: 198,
    summary: "Yelken eğitimleri, liman gezileri ve sektör buluşmaları.",
    about: ["Denizcilik Fakültesi öğrencileri başta olmak üzere herkese açık."],
    requirement: "Açık başvuru.",
    frequency: "Ayda iki etkinlik",
    room: "Denizcilik Fakültesi",
    questions: [],
    membership: "none",
  },
  {
    slug: "toplum-gonulluleri",
    name: "Toplum Gönüllüleri",
    short: "Toplum Gönüllüleri",
    initials: "TG",
    tint: "coral",
    category: "Sosyal sorumluluk",
    members: 306,
    summary: "Kermesler, okul ziyaretleri ve kampüs içi yardım kampanyaları.",
    about: ["Bandırma'daki köy okullarıyla kardeş okul çalışması yürütüyoruz."],
    requirement: "Açık başvuru.",
    frequency: "Kampanya dönemlerinde",
    room: "Öğrenci Merkezi",
    questions: [
      { id: "toplum-gonulluleri-1", text: "Hangi gönüllülük alanı sana daha yakın?" },
    ],
    membership: "none",
  },
  {
    slug: "girisimcilik",
    name: "Girişimcilik Topluluğu",
    short: "Girişimcilik",
    initials: "GT",
    tint: "butter",
    category: "Kariyer",
    members: 148,
    summary: "Mezun sohbetleri, fikir maratonları ve kariyer günleri.",
    about: ["Her ay bir mezun ya da yerel girişimciyle söyleşi yapıyoruz."],
    requirement: "Açık başvuru.",
    frequency: "Ayda bir söyleşi",
    room: "İİBF, B-104",
    questions: [
      { id: "girisimcilik-1", text: "Üzerinde düşündüğün bir iş fikri var mı?" },
      { id: "girisimcilik-2", text: "Toplulukta hangi işte yer almak istersin?" },
    ],
    membership: "none",
  },
  {
    slug: "munazara",
    name: "Münazara Topluluğu",
    short: "Münazara",
    initials: "MÜ",
    tint: "butter",
    category: "Kariyer",
    members: 71,
    summary: "Haftalık münazara pratiği ve üniversiteler arası turnuvalar.",
    about: ["İngilizce ve Türkçe münazara takımlarımız var."],
    requirement: "Seçmeli. Kısa bir deneme konuşması isteniyor.",
    frequency: "Her salı",
    room: "Amfi 2",
    questions: [
      { id: "munazara-1", text: "Daha önce münazara ya da sunum deneyimin oldu mu?" },
      { id: "munazara-2", text: "Hangi konularda tartışmayı seversin?" },
      { id: "munazara-3", text: "Haftalık antrenmanlara katılabilir misin?" },
    ],
    membership: "rejected",
  },
  {
    slug: "tiyatro",
    name: "Tiyatro Topluluğu",
    short: "Tiyatro",
    initials: "TY",
    tint: "peach",
    category: "Sanat ve kültür",
    members: 139,
    summary: "Dönem sonu oyunu, doğaçlama ve diksiyon çalışmaları.",
    about: ["Sahneye çıkmak istemeyenler için dekor ve ışık ekibi de var."],
    requirement: "Açık başvuru.",
    frequency: "Salı ve perşembe akşamları",
    room: "Kültür Merkezi sahnesi",
    questions: [
      { id: "tiyatro-1", text: "Sahnede mi, sahne arkasında mı yer almak istersin?" },
    ],
    membership: "none",
  },
  simpleClub({ slug: "siber-guvenlik", name: "Siber Güvenlik Topluluğu", short: "Siber Güvenlik", initials: "SG", tint: "lilac", category: "Teknoloji", members: 127, summary: "CTF yarışmaları ve güvenlik atölyeleri." }),
  simpleClub({ slug: "kitap", name: "Kitap Topluluğu", short: "Kitap Topluluğu", initials: "KT", tint: "peach", category: "Sanat ve kültür", members: 118, summary: "Ayda bir kitap, ayda bir buluşma." }),
  simpleClub({ slug: "yelken", name: "Yelken Topluluğu", short: "Yelken", initials: "YT", tint: "sage", category: "Spor ve doğa", members: 84, summary: "Marmara'da yelken eğitimi ve yarışlar." }),
  { ...simpleClub({ slug: "satranc", name: "Satranç Topluluğu", short: "Satranç", initials: "ST", tint: "sage", category: "Spor ve doğa", members: 109, summary: "Haftalık turnuvalar ve başlangıç dersleri." }), questions: [], membership: "admin" },
  simpleClub({ slug: "cevre", name: "Çevre Topluluğu", short: "Çevre", initials: "ÇT", tint: "coral", category: "Sosyal sorumluluk", members: 88, summary: "Sahil temizliği ve kampüste geri dönüşüm." }),
  simpleClub({ slug: "muzik", name: "Müzik Topluluğu", short: "Müzik", initials: "MT", tint: "peach", category: "Sanat ve kültür", members: 157, summary: "Kampüs konserleri ve enstrüman grupları." }),
];

export const events: Event[] = [
  {
    id: "evt-01",
    slug: "topluluk-tanitim-standi",
    title: "Topluluk Tanıtım Standı",
    club: "toplum-gonulluleri",
    date: "2026-12-08",
    start: "12:00",
    end: "15:00",
    place: "Kafeterya önü",
    registered: 0,
    description: ["Kış kampanyası için gönüllü kaydı ve bağış kutusu."],
    registration: "none",
  },
  {
    id: "evt-02",
    slug: "dogaclama-gecesi",
    title: "Doğaçlama Gecesi",
    club: "tiyatro",
    date: "2026-12-09",
    start: "19:00",
    end: "21:00",
    place: "Kültür Merkezi sahnesi",
    capacity: 80,
    registered: 41,
    cancelled: true,
    description: ["Sahne bakımı nedeniyle iptal edildi. Yeni tarih duyurulacak."],
    registration: "registered",
  },
  {
    id: "evt-03",
    slug: "git-github-atolyesi",
    title: "Git ve GitHub Atölyesi",
    club: "yazilim-bilisim",
    date: "2026-12-10",
    start: "15:30",
    end: "17:30",
    place: "Konferans Salonu",
    capacity: 60,
    registered: 48,
    description: [
      "Git'i hiç kullanmamış olanlar için uygulamalı bir başlangıç. Depo açmaktan ilk pull request'e kadar adım adım ilerleyeceğiz.",
      "Atölye sonunda topluluğun açık kaynak projesine küçük bir katkı yapmış olacaksınız.",
    ],
    program: [
      { time: "15:30", text: "Git nedir, neden kullanılır?" },
      { time: "16:00", text: "Uygulama: ilk depo, commit ve dal" },
      { time: "16:45", text: "GitHub'da pull request açma" },
      { time: "17:15", text: "Soru-cevap" },
    ],
    bring: "Dizüstü bilgisayar ve GitHub hesabı",
    registration: "registered",
  },
  {
    id: "evt-04",
    slug: "python-giris",
    title: "Python'a Giriş",
    club: "yazilim-bilisim",
    date: "2026-11-26",
    start: "15:30",
    end: "17:00",
    place: "Konferans Salonu",
    capacity: 60,
    registered: 52,
    description: ["Dönemin ilk atölyesi."],
    registration: "registered",
  },
  {
    id: "evt-05",
    slug: "acik-kaynak-katki-gunu",
    title: "Açık Kaynak Katkı Günü",
    club: "yazilim-bilisim",
    date: "2026-12-17",
    start: "13:00",
    end: "18:00",
    place: "Mühendislik Fakültesi, Z-12",
    capacity: 40,
    registered: 22,
    registrationDeadline: "2026-12-15",
    description: ["Gün boyu küçük gruplarla açık kaynak projelere katkı yapıyoruz."],
    registration: "none",
  },
  {
    id: "evt-06",
    slug: "lehim-atolyesi",
    title: "Lehim Atölyesi",
    club: "robotik",
    date: "2026-12-10",
    start: "16:00",
    end: "18:00",
    place: "Elektronik Laboratuvarı",
    capacity: 20,
    registered: 19,
    description: [
      "Lehim yapmayı ilk kez deneyecekler için. Malzemeler topluluktan, sadece kendinizi getirin.",
    ],
    bring: "Uzun saçlar için toka",
    registration: "none",
  },
  {
    id: "evt-07",
    slug: "munazara-on-eleme",
    title: "Münazara Turnuvası: Ön Eleme",
    club: "munazara",
    date: "2026-12-11",
    start: "18:00",
    end: "21:00",
    place: "Amfi 2",
    capacity: 80,
    registered: 34,
    description: ["Seyirci olarak herkes gelebilir."],
    registration: "none",
  },
  {
    id: "evt-08",
    slug: "gun-batimi-cekimi",
    title: "Sahilde Gün Batımı Çekimi",
    club: "fotografcilik",
    date: "2026-12-12",
    start: "16:30",
    end: "18:30",
    place: "Buluşma: Ana kapı",
    capacity: 25,
    registered: 16,
    membersOnly: true,
    description: ["Sahil yolu boyunca yürüyerek çekim yapacağız."],
    registration: "none",
  },
  {
    id: "evt-09",
    slug: "kapidag-yuruyusu",
    title: "Kapıdağ Yürüyüşü",
    club: "dagcilik",
    date: "2026-12-13",
    start: "08:00",
    end: "16:00",
    place: "Kalkış: Ana kapı otobüs durağı",
    capacity: 30,
    registered: 30,
    description: [
      "Orta zorlukta, yaklaşık 12 km'lik bir parkur. Ulaşım topluluk tarafından sağlanıyor.",
    ],
    bring: "Su, yürüyüş ayakkabısı, yağmurluk",
    registration: "none",
  },
  {
    id: "evt-10",
    slug: "kis-kumbarasi-kermesi",
    title: "Kış Kumbarası Kermesi",
    club: "toplum-gonulluleri",
    date: "2026-12-16",
    start: "11:00",
    end: "16:00",
    place: "Kafeterya önü",
    capacity: 25,
    registered: 18,
    registrationDeadline: "2026-12-09",
    description: ["Gelir kardeş okulumuzun kışlık ihtiyaçlarına gidecek."],
    registration: "none",
  },
  {
    id: "evt-11",
    slug: "mezun-sohbetleri",
    title: "Mezun Sohbetleri: İlk İşim",
    club: "girisimcilik",
    date: "2026-12-17",
    start: "14:00",
    end: "15:30",
    place: "İİBF Konferans Salonu",
    capacity: 120,
    registered: 57,
    description: ["Üç mezunumuz ilk iş deneyimlerini anlatıyor."],
    registration: "none",
  },
];

export const announcements: Announcement[] = [
  {
    club: "yazilim-bilisim",
    title: "Hackathon takımları belli oldu",
    body: "Bahar hackathon'u için 9 takım kuruldu. Takımı olmayanlar 20 Aralık'a kadar formu doldurabilir.",
    date: "2026-12-09",
  },
  {
    club: "yazilim-bilisim",
    title: "Topluluk odası anahtar düzeni",
    body: "Yalnızca üyeler görebilir.",
    date: "2026-12-05",
    membersOnly: true,
  },
  {
    club: "dagcilik",
    title: "Kapıdağ yürüyüşünün kontenjanı doldu",
    body: "20 Aralık'taki Kuş Cenneti yürüyüşüne kayıtlar pazartesi açılıyor.",
    date: "2026-12-09",
  },
];

// Adres uydurmadır; ornek.com gerçek bir kişiye ait değildir.
export const currentUser = { name: "Elif K.", initials: "EK", email: "elif.k@ornek.com", emailVerified: true };

export function getClub(slug: string) {
  return clubs.find((c) => c.slug === slug);
}

export function getEvent(slug: string) {
  return events.find((e) => e.slug === slug);
}

export function eventsOfClub(slug: string) {
  return events.filter((e) => e.club === slug);
}

// Bildirim örnekleri (PRD US-10: üyelik kararı, etkinlik iptali, tarih/yer değişikliği)
export type MockNotification = {
  id: string;
  text: string;
  club: string;
  href: string;
  date: string;
  read: boolean;
};

export const notifications: MockNotification[] = [
  {
    id: "n1",
    text: "Doğaçlama Gecesi iptal edildi.",
    club: "tiyatro",
    href: "/e/dogaclama-gecesi",
    date: "2026-12-09",
    read: false,
  },
  {
    id: "n2",
    text: "Münazara Topluluğu başvurun kabul edilmedi. İstersen yeniden başvurabilirsin.",
    club: "munazara",
    href: "/k/munazara",
    date: "2026-12-08",
    read: false,
  },
  {
    id: "n3",
    text: "Yazılım ve Bilişim Topluluğu'na üye oldun.",
    club: "yazilim-bilisim",
    href: "/k/yazilim-bilisim",
    date: "2026-11-21",
    read: true,
  },
];
