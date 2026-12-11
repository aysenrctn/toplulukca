/*
  ÖRNEK VERİDİR.
  Backend API hazır olana kadar sayfaları çalıştırmak için kullanılır.
  Kulüpler, etkinlikler ve kişiler uydurmadır; kişi adları kısaltılmıştır
  (ör. "Deniz A."). Gerçek kişi bilgisi eklemeyin.
  API bağlanınca bu klasör yalnızca testlerde ve geliştirmede kullanılacak.
*/

import type { Announcement, Application, ApplicationQuestion, Club, Event } from "@/lib/types";

function ask(id: string, text: string, required = true): ApplicationQuestion {
  return { id, text, required };
}

// Az ayrıntılı örnek kulüpler için kısayol
function simpleClub(c: Pick<Club, "slug" | "name" | "short" | "initials" | "tint" | "category" | "members" | "summary"> & { president: string }): Club {
  return {
    ...c,
    about: [c.summary],
    requirement: "Açık başvuru.",
    frequency: "Haftada bir",
    room: "Öğrenci Merkezi",
    board: [{ name: c.president, role: "Başkan" }],
    questions: [ask(`${c.slug}-1`, "Kulüpte en çok neyle ilgilenmek istersin?")],
    membership: "none",
  };
}

export const TODAY = "2026-12-10";

export const clubs: Club[] = [
  {
    slug: "yazilim-bilisim",
    name: "Yazılım ve Bilişim Kulübü",
    short: "Yazılım ve Bilişim",
    initials: "YB",
    tint: "pink",
    category: "Teknoloji",
    members: 417,
    summary: "Haftalık atölyeler, hackathon'lar ve açık kaynak çalışmaları.",
    about: [
      "Bölümü fark etmeksizin kod yazmayı öğrenmek ya da öğrettiklerini paylaşmak isteyen herkesi bekliyoruz.",
      "Dönem boyunca her perşembe bir atölye yapıyoruz. Bahar döneminde kampüs içi bir hackathon düzenliyoruz.",
    ],
    requirement: "BANÜ öğrencisi olmak yeterli. Başvuruda iki kısa soru var.",
    frequency: "Her perşembe 15:30",
    room: "Mühendislik Fakültesi, Z-12",
    board: [
      { name: "Deniz A.", role: "Başkan" },
      { name: "Zeynep T.", role: "Başkan yardımcısı" },
      { name: "Mert Ç.", role: "Etkinlik sorumlusu" },
    ],
    questions: [
      ask("yb-1", "Kulüpte en çok hangi alanda çalışmak istersin? Web, mobil, oyun, yapay zekâ ya da başka bir şey olabilir."),
      ask("yb-2", "Daha önce bir proje yaptıysan kısaca anlatır mısın?", false),
    ],
    membership: "member",
  },
  {
    slug: "robotik",
    name: "Robotik Kulübü",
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
    board: [
      { name: "Elif K.", role: "Başkan" },
      { name: "Kaan B.", role: "Takım kaptanı" },
    ],
    questions: [
      ask("rb-1", "Takımda hangi tarafta yer almak istersin: mekanik, elektronik ya da yazılım?"),
      ask("rb-2", "Daha önce lehim, Arduino ya da benzeri bir kartla çalıştın mı?", false),
    ],
    membership: "admin",
  },
  {
    slug: "fotografcilik",
    name: "Fotoğrafçılık Kulübü",
    short: "Fotoğrafçılık",
    initials: "FK",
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
    board: [
      { name: "Selin Y.", role: "Başkan" },
      { name: "Bora D.", role: "Sergi sorumlusu" },
    ],
    questions: [
      ask("fk-1", "En çok neyi çekmeyi seviyorsun?"),
      ask("fk-2", "Cumartesi çekim turlarına genelde katılabilir misin?"),
      ask("fk-3", "Dönem sonu sergisinin hazırlığında görev almak ister misin?", false),
    ],
    membership: "pending",
  },
  {
    slug: "dagcilik",
    name: "Dağcılık ve Doğa Sporları Kulübü",
    short: "Dağcılık ve Doğa",
    initials: "DD",
    tint: "sage",
    category: "Spor ve doğa",
    members: 263,
    summary: "Hafta sonu yürüyüşleri, kamp ve tırmanış eğitimleri.",
    about: [
      "Kapıdağ, Kuş Cenneti ve çevre parkurlarda hafta sonu yürüyüşleri yapıyoruz. Ekipman kulüp odasından ödünç alınabilir.",
    ],
    requirement: "Açık başvuru. Kamplara katılmak için temel eğitim gerekli.",
    frequency: "Hafta sonları",
    room: "Spor Salonu yanı, kulüp odası",
    board: [
      { name: "Ahmet S.", role: "Başkan" },
      { name: "İrem O.", role: "Rota sorumlusu" },
    ],
    questions: [
      ask("dd-1", "Daha önce kamp ya da uzun yürüyüş deneyimin oldu mu?"),
      ask("dd-2", "Seni en çok hangi etkinlik çekiyor: yürüyüş, kamp ya da tırmanış?", false),
    ],
    membership: "none",
  },
  {
    slug: "denizcilik",
    name: "Denizcilik Kulübü",
    short: "Denizcilik",
    initials: "DK",
    tint: "mint",
    category: "Denizcilik",
    members: 198,
    summary: "Yelken eğitimleri, liman gezileri ve sektör buluşmaları.",
    about: ["Denizcilik Fakültesi öğrencileri başta olmak üzere herkese açık."],
    requirement: "Açık başvuru.",
    frequency: "Ayda iki etkinlik",
    room: "Denizcilik Fakültesi",
    board: [{ name: "Oğuz E.", role: "Başkan" }],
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
    board: [{ name: "Ece N.", role: "Başkan" }],
    questions: [ask("tg-1", "Hangi çalışmalarda yer almak istersin: okul ziyaretleri, kermes ya da kampanyalar?")],
    membership: "none",
  },
  {
    slug: "girisimcilik",
    name: "Girişimcilik Kulübü",
    short: "Girişimcilik",
    initials: "GK",
    tint: "butter",
    category: "Kariyer",
    members: 148,
    summary: "Mezun sohbetleri, fikir maratonları ve kariyer günleri.",
    about: ["Her ay bir mezun ya da yerel girişimciyle söyleşi yapıyoruz."],
    requirement: "Açık başvuru.",
    frequency: "Ayda bir söyleşi",
    room: "İİBF, B-104",
    board: [{ name: "Can P.", role: "Başkan" }],
    questions: [
      ask("gk-1", "Üzerinde düşündüğün bir fikir ya da ilgilendiğin bir sektör var mı?"),
      ask("gk-2", "Kulüpte hangi işlerde görev almak istersin?", false),
    ],
    membership: "none",
  },
  {
    slug: "munazara",
    name: "Münazara Kulübü",
    short: "Münazara",
    initials: "MÜ",
    tint: "sand",
    category: "Kariyer",
    members: 71,
    summary: "Haftalık münazara pratiği ve üniversiteler arası turnuvalar.",
    about: ["İngilizce ve Türkçe münazara takımlarımız var."],
    requirement: "Seçmeli. Kısa bir deneme konuşması isteniyor.",
    frequency: "Her salı",
    room: "Amfi 2",
    board: [{ name: "Defne R.", role: "Başkan" }],
    questions: [
      ask("mu-1", "Daha önce münazara ya da sunum deneyimin oldu mu?"),
      ask("mu-2", "Türkçe takımda mı, İngilizce takımda mı yer almak istersin?"),
      ask("mu-3", "Tartışmayı en çok sevdiğin bir konu var mı?", false),
    ],
    membership: "rejected",
  },
  {
    slug: "tiyatro",
    name: "Tiyatro Kulübü",
    short: "Tiyatro",
    initials: "TY",
    tint: "pink",
    category: "Sanat ve kültür",
    members: 139,
    summary: "Dönem sonu oyunu, doğaçlama ve diksiyon çalışmaları.",
    about: ["Sahneye çıkmak istemeyenler için dekor ve ışık ekibi de var."],
    requirement: "Açık başvuru.",
    frequency: "Salı ve perşembe akşamları",
    room: "Kültür Merkezi sahnesi",
    board: [{ name: "Melis Ş.", role: "Başkan" }],
    questions: [ask("ty-1", "Sahnede mi, sahne arkasında mı (dekor, ışık, kostüm) yer almak istersin?")],
    membership: "none",
  },
  simpleClub({ slug: "siber-guvenlik", name: "Siber Güvenlik Kulübü", short: "Siber Güvenlik", initials: "SG", tint: "sand", category: "Teknoloji", members: 127, summary: "CTF yarışmaları ve güvenlik atölyeleri.", president: "Emre T." }),
  simpleClub({ slug: "kitap", name: "Kitap Kulübü", short: "Kitap Kulübü", initials: "KK", tint: "butter", category: "Sanat ve kültür", members: 118, summary: "Ayda bir kitap, ayda bir buluşma.", president: "Nil A." }),
  simpleClub({ slug: "yelken", name: "Yelken Kulübü", short: "Yelken", initials: "YK", tint: "mint", category: "Spor ve doğa", members: 84, summary: "Marmara'da yelken eğitimi ve yarışlar.", president: "Arda K." }),
  simpleClub({ slug: "satranc", name: "Satranç Kulübü", short: "Satranç", initials: "SK", tint: "lilac", category: "Spor ve doğa", members: 109, summary: "Haftalık turnuvalar ve başlangıç dersleri.", president: "Berk Y." }),
  simpleClub({ slug: "cevre", name: "Çevre Kulübü", short: "Çevre", initials: "ÇK", tint: "sage", category: "Sosyal sorumluluk", members: 88, summary: "Sahil temizliği ve kampüste geri dönüşüm.", president: "Duru S." }),
  simpleClub({ slug: "muzik", name: "Müzik Kulübü", short: "Müzik", initials: "MK", tint: "coral", category: "Sanat ve kültür", members: 157, summary: "Kampüs konserleri ve enstrüman grupları.", president: "Ozan B." }),
];

export const events: Event[] = [
  {
    slug: "kulup-tanitim-standi",
    title: "Kulüp Tanıtım Standı",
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
    registration: "none",
  },
  {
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
      "Atölye sonunda kulübün açık kaynak projesine küçük bir katkı yapmış olacaksınız.",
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
    registration: "none",
  },
  {
    slug: "acik-kaynak-katki-gunu",
    title: "Açık Kaynak Katkı Günü",
    club: "yazilim-bilisim",
    date: "2026-12-17",
    start: "13:00",
    end: "18:00",
    place: "Mühendislik Fakültesi, Z-12",
    capacity: 40,
    registered: 22,
    description: ["Gün boyu küçük gruplarla açık kaynak projelere katkı yapıyoruz."],
    registration: "none",
  },
  {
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
      "Lehim yapmayı ilk kez deneyecekler için. Malzemeler kulüpten, sadece kendinizi getirin.",
    ],
    bring: "Uzun saçlar için toka",
    registration: "none",
  },
  {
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
      "Orta zorlukta, yaklaşık 12 km'lik bir parkur. Ulaşım kulüp tarafından sağlanıyor.",
    ],
    bring: "Su, yürüyüş ayakkabısı, yağmurluk",
    registration: "none",
  },
  {
    slug: "kis-kumbarasi-kermesi",
    title: "Kış Kumbarası Kermesi",
    club: "toplum-gonulluleri",
    date: "2026-12-16",
    start: "11:00",
    end: "16:00",
    place: "Kafeterya önü",
    capacity: 25,
    registered: 18,
    description: ["Gelir kardeş okulumuzun kışlık ihtiyaçlarına gidecek."],
    registration: "none",
  },
  {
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
    title: "Kulüp odası anahtar düzeni",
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

export const currentUser = { name: "Elif K.", initials: "EK" };

/*
  Robotik Kulübü'ne gelen başvurular (örnek kullanıcı bu kulübün yöneticisi).
  Cevaplar sorunun başvuru anındaki metniyle saklanır: "ap-6" kulüp soruyu
  değiştirmeden önce gönderildiği için eski metni gösterir.
*/
const RB1 = "Takımda hangi tarafta yer almak istersin: mekanik, elektronik ya da yazılım?";
const RB2 = "Daha önce lehim, Arduino ya da benzeri bir kartla çalıştın mı?";

export const applications: Application[] = [
  {
    id: "ap-1",
    club: "robotik",
    applicant: "Yusuf D.",
    initials: "YD",
    appliedAt: "2026-12-09",
    status: "pending",
    answers: [
      { question: RB1, answer: "Yazılım. Python biliyorum, ROS'u öğrenmek istiyorum." },
      { question: RB2, answer: "Lisede bir çizgi izleyen robot yapmıştık, Arduino Uno ile." },
    ],
  },
  {
    id: "ap-2",
    club: "robotik",
    applicant: "Sena G.",
    initials: "SG",
    appliedAt: "2026-12-09",
    status: "pending",
    answers: [
      { question: RB1, answer: "Elektronik. Devre kurmayı seviyorum ama lehim konusunda yeniyim." },
      { question: RB2, answer: "" },
    ],
  },
  {
    id: "ap-3",
    club: "robotik",
    applicant: "Batuhan K.",
    initials: "BK",
    appliedAt: "2026-12-08",
    status: "pending",
    answers: [
      { question: RB1, answer: "Mekanik. Makine mühendisliği 2. sınıftayım, SolidWorks kullanıyorum." },
      { question: RB2, answer: "Hayır, ama atölyelere katılmak isterim." },
    ],
  },
  {
    id: "ap-4",
    club: "robotik",
    applicant: "Ilgın A.",
    initials: "IA",
    appliedAt: "2026-12-06",
    status: "pending",
    answers: [
      { question: RB1, answer: "Henüz karar vermedim, önce temel elektronik atölyesini görmek istiyorum." },
      { question: RB2, answer: "Bir kez sensör okuma denemesi yaptım." },
    ],
  },
  {
    id: "ap-5",
    club: "robotik",
    applicant: "Tuna Ö.",
    initials: "TÖ",
    appliedAt: "2026-12-04",
    status: "approved",
    decidedAt: "2026-12-05",
    answers: [
      { question: RB1, answer: "Yazılım, özellikle görüntü işleme." },
      { question: RB2, answer: "Raspberry Pi ile kamera projesi yaptım." },
    ],
  },
  {
    id: "ap-6",
    club: "robotik",
    applicant: "Derin M.",
    initials: "DM",
    appliedAt: "2026-11-27",
    status: "rejected",
    decidedAt: "2026-11-29",
    answers: [{ question: "Neden robotik kulübüne katılmak istiyorsun?", answer: "Arkadaşlarım burada." }],
  },
];

export function applicationsOfClub(slug: string) {
  return applications.filter((a) => a.club === slug);
}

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
    text: "Münazara Kulübü başvurun kabul edilmedi. İstersen yeniden başvurabilirsin.",
    club: "munazara",
    href: "/k/munazara",
    date: "2026-12-08",
    read: false,
  },
  {
    id: "n3",
    text: "Yazılım ve Bilişim Kulübü'ne üye oldun.",
    club: "yazilim-bilisim",
    href: "/k/yazilim-bilisim",
    date: "2026-11-21",
    read: true,
  },
];
