/*
  ÖRNEK VERİDİR. Yönetim panelini API gelene kadar çalıştırır; yalnızca sunucu bileşenlerinden import edilir.
  Kişiler uydurmadır, adları kısaltılmıştır. Gerçek kişi bilgisi eklemeyin.
  Örnek oturumdaki kişi Robotik'te bütün izinlere, Satranç'ta yalnızca etkinlik ve duyuru izinlerine sahiptir.
  Robotik'te yönetici atama (ADMINS) izni yalnızca ondadır: "son yönetici" uyarısı orada görünür.
*/
import "server-only";
import type {
  AdminEvent,
  Application,
  EventRegistration,
  ManagedCommunity,
  Member,
  OpeningRequest,
  PlatformCommunity,
} from "@/lib/admin-types";
import { PERMISSIONS } from "@/lib/admin";
import { addDays } from "@/lib/format";
import { institution } from "@/config/institution";
import { clubs, currentUser, getClub } from "./data";

const FIRST = "Ada Ahmet Arda Aslı Batuhan Beren Berk Burcu Can Cem Ceren Defne Deniz Derin Duru Ece Efe Emir Eren Gizem Ilgın İrem Kaan Kerem Melis Mert Naz Onur Pelin Selin Sena Tuna Umut Yağmur Yusuf Zeynep".split(" ");
const LAST = "ABCÇDEGHKLMNÖPRSŞTUVYZ".split("");

/* Uydurma adlar: sıra sabittir, her çalıştırmada aynı liste çıkar */
const people = (count: number, seed: number) =>
  Array.from({ length: count }, (_, i) => `${FIRST[(i * 7 + seed) % FIRST.length]} ${LAST[(i * 5 + seed + Math.floor(i / FIRST.length)) % LAST.length]}.`);

function makeMembers(prefix: string, count: number, seed: number, admins: string[]): Member[] {
  const rest = people(count - admins.length, seed).map((fullName, i) => ({
    id: `${prefix}-u${i + 1}`,
    fullName,
    role: "MEMBER" as const,
    joinedAt: addDays("2026-12-07", -((i * 11 + seed) % 420)),
  }));
  const lead = admins.map((fullName, i) => ({
    id: `${prefix}-a${i + 1}`,
    fullName,
    role: "ADMIN" as const,
    joinedAt: addDays("2025-10-06", i * 23),
  }));
  return [...lead, ...rest];
}

const registrations = (event: string, count: number, seed: number, taken = false): EventRegistration[] =>
  people(count, seed).map((fullName, i) => ({
    id: `${event}-k${i + 1}`,
    fullName,
    attended: taken ? (i % 9 === 8 ? null : i % 5 !== 3) : null,
  }));

const base: Pick<AdminEvent, "locationType" | "registrationRule" | "registrationDeadline" | "bring" | "program"> = {
  locationType: "IN_PERSON",
  registrationRule: "OPEN",
  registrationDeadline: "",
  bring: "",
  program: [],
};

// Sorular topluluk sayfasındakiyle aynı kaynaktan gelir (mocks/data.ts)
const ROBOTIK_QUESTIONS = getClub("robotik")!.questions;
const [ALAN, DENEYIM] = ROBOTIK_QUESTIONS.map((q) => q.text);
const application = (
  id: string,
  fullName: string,
  appliedAt: string,
  [a, b]: [string, string],
  decision?: Pick<Application, "status" | "decidedAt">,
): Application => ({
  id,
  fullName,
  appliedAt,
  status: "PENDING",
  ...decision,
  answers: [
    { questionId: "rb-1", question: ALAN, answer: a },
    { questionId: "rb-2", question: DENEYIM, answer: b },
  ],
});

const pageOf = (slug: string): ManagedCommunity["page"] => {
  const c = getClub(slug)!;
  return {
    shortDescription: c.summary,
    description: c.about.join("\n\n"),
    category: c.category,
    brandColor: c.tint,
    audience: c.requirement ?? "",
    joinCondition: "",
    meetingFrequency: c.frequency ?? "",
  };
};

const robotikEvents: AdminEvent[] = [
  {
    ...base,
    id: "rb-e1",
    title: "Lehim Atölyesi",
    description: "Lehim yapmayı ilk kez deneyecekler için. Malzemeler topluluktan.",
    date: "2026-12-10",
    start: "16:00",
    end: "18:00",
    location: "Elektronik Laboratuvarı",
    capacity: 20,
    status: "PUBLISHED",
    registrations: registrations("rb-e1", 19, 3),
  },
  {
    ...base,
    id: "rb-e2",
    title: "Çizgi izleyen robot: ilk montaj",
    description: "Üç kişilik takımlarla şasi montajı ve motor bağlantısı. Takımın yoksa yerinde kurulur.",
    date: "2026-12-16",
    start: "15:00",
    end: "17:30",
    location: "Elektronik Laboratuvarı",
    capacity: 18,
    registrationRule: "MEMBERS_ONLY",
    registrationDeadline: "2026-12-15",
    bring: "Varsa kendi havya ve yan keskin pensen",
    program: [
      { time: "15:00", text: "Takımların kurulması ve parça dağıtımı" },
      { time: "15:20", text: "Şasi montajı" },
      { time: "16:30", text: "Motor ve sürücü bağlantısı" },
      { time: "17:10", text: "İlk deneme sürüşü" },
    ],
    status: "PUBLISHED",
    registrations: registrations("rb-e2", 13, 11),
  },
  {
    ...base,
    id: "rb-e3",
    title: "Dönem sonu toplantısı",
    description: "Bahar dönemi takımları ve görev dağılımı.",
    date: "2026-12-23",
    start: "17:00",
    end: "18:00",
    location: "Mühendislik Fakültesi, Z-07",
    capacity: null,
    registrationRule: "MEMBERS_ONLY",
    status: "DRAFT",
    registrations: [],
  },
  {
    ...base,
    id: "rb-e4",
    title: "Arduino'ya giriş",
    description: "Sensör okuma ve LED sürme.",
    date: "2026-11-25",
    start: "15:00",
    end: "17:00",
    location: "Elektronik Laboratuvarı",
    capacity: 24,
    status: "PUBLISHED",
    registrations: registrations("rb-e4", 23, 19, true),
  },
  {
    ...base,
    id: "rb-e5",
    title: "Drone gösterisi",
    description: "Açık havada kısa uçuş gösterisi.",
    date: "2026-11-18",
    start: "13:00",
    end: "14:00",
    location: "Merkez çim alan",
    capacity: null,
    status: "CANCELLED",
    cancelReason: "Rüzgâr nedeniyle uçuş izni verilmedi.",
    registrations: registrations("rb-e5", 37, 5),
  },
];

const robotik: ManagedCommunity = {
  slug: "robotik",
  name: getClub("robotik")!.name,
  short: getClub("robotik")!.short,
  me: "rb-a1",
  permissions: ["MEMBERS", "EVENTS", "ANNOUNCEMENTS", "COMMUNITY", "ADMINS"],
  page: pageOf("robotik"),
  questions: ROBOTIK_QUESTIONS,
  applications: [
    application("ap-1", "Ilgın A.", "2026-12-06", ["Henüz karar vermedim, önce temel elektronik atölyesini görmek istiyorum.", "Bir kez sensör okuma denemesi yaptım."]),
    application("ap-2", "Batuhan K.", "2026-12-08", ["Mekanik. Makine mühendisliği 2. sınıftayım, SolidWorks kullanıyorum.", "Hayır, ama atölyelere katılmak isterim."]),
    application("ap-3", "Sena G.", "2026-12-09", ["Elektronik. Devre kurmayı seviyorum ama lehim konusunda yeniyim.", "Hayır, ilk kez deneyeceğim."]),
    application("ap-4", "Yusuf D.", "2026-12-09", ["Yazılım. Python biliyorum, ROS öğrenmek istiyorum.", "Lisede Arduino Uno ile çizgi izleyen bir robot yapmıştık."]),
    application("ap-5", "Tuna Ö.", "2026-12-04", ["Yazılım, özellikle görüntü işleme.", "Raspberry Pi ile kamera projesi yaptım."], { status: "APPROVED", decidedAt: "2026-12-05" }),
    application("ap-6", "Ceren V.", "2026-12-01", ["Mekanik tasarım.", "3B yazıcıyla parça bastım."], { status: "APPROVED", decidedAt: "2026-12-03" }),
    application("ap-7", "Derin M.", "2026-11-27", ["Emin değilim.", "Hayır."], { status: "REJECTED", decidedAt: "2026-11-29" }),
  ],
  members: makeMembers("rb", 93, 4, [currentUser.name, "Okan E.", "Ece A."]),
  // "rb-a0" yöneticilikten ayrılmış biridir: verdiği izni ADMINS izni olan geri alabilir (karar #21)
  admins: [
    { id: "rb-a1", fullName: currentUser.name, grants: (["MEMBERS", "EVENTS", "ANNOUNCEMENTS", "COMMUNITY", "ADMINS"] as const).map((permission) => ({ permission, grantedBy: null })) },
    { id: "rb-a2", fullName: "Okan E.", grants: [{ permission: "MEMBERS", grantedBy: null }, { permission: "EVENTS", grantedBy: "rb-a1" }] },
    { id: "rb-a3", fullName: "Ece A.", grants: [{ permission: "ANNOUNCEMENTS", grantedBy: "rb-a1" }, { permission: "EVENTS", grantedBy: "rb-a2" }, { permission: "MEMBERS", grantedBy: "rb-a0" }] },
  ],
  events: robotikEvents,
  announcements: [
    { id: "rb-d1", title: "Laboratuvar güvenliği eğitimi 14 Aralık'ta", content: "Laboratuvarı kullanacak herkesin katılması gerekiyor. Eğitim yaklaşık bir saat sürüyor.", visibility: "PUBLIC", status: "PUBLISHED", publishedAt: "2026-12-07" },
    { id: "rb-d2", title: "Dolap anahtarları", content: "Malzeme dolabının anahtarı artık Okan'da. Aldığınız parçayı listeye yazın.", visibility: "MEMBERS_ONLY", status: "PUBLISHED", publishedAt: "2026-12-02" },
    { id: "rb-d3", title: "Drone gösterisi ertelendi", content: "Yeni tarih belli olunca duyuracağız.", visibility: "PUBLIC", status: "UNPUBLISHED", publishedAt: "2026-11-17" },
  ],
};

const satranc: ManagedCommunity = {
  slug: "satranc",
  name: getClub("satranc")!.name,
  short: getClub("satranc")!.short,
  me: "sk-a2",
  permissions: ["EVENTS", "ANNOUNCEMENTS"],
  page: pageOf("satranc"),
  questions: [],
  // Üyeler izni yok: başvuru ve üye listesi bu yöneticiye hiç gönderilmez.
  applications: [],
  members: [],
  admins: [
    { id: "sk-a1", fullName: "Pelin R.", grants: (["MEMBERS", "EVENTS", "ANNOUNCEMENTS", "COMMUNITY", "ADMINS"] as const).map((permission) => ({ permission, grantedBy: null })) },
    { id: "sk-a2", fullName: currentUser.name, grants: [{ permission: "EVENTS", grantedBy: "sk-a1" }, { permission: "ANNOUNCEMENTS", grantedBy: "sk-a1" }] },
  ],
  events: [
    {
      ...base,
      id: "sk-e1",
      title: "Hızlı satranç turnuvası",
      description: "Beş tur, kişi başı on dakika. Takım getirmene gerek yok.",
      date: "2026-12-18",
      start: "17:00",
      end: "20:00",
      location: "Öğrenci Merkezi, 1. kat",
      capacity: 32,
      status: "PUBLISHED",
      registrations: registrations("sk-e1", 17, 8),
    },
  ],
  announcements: [
    { id: "sk-d1", title: "Çarşamba dersleri 17:30'a alındı", content: "Başlangıç dersleri bu haftadan itibaren 17:30'da.", visibility: "PUBLIC", status: "PUBLISHED", publishedAt: "2026-12-06" },
  ],
};

export const managedCommunities: ManagedCommunity[] = [robotik, satranc];

/* Platformun atadığı yönetici bütün izinlerle başlar */
const allFromPlatform = PERMISSIONS.map(({ key }) => ({ permission: key, source: "PLATFORM" as const }));

export const platformCommunities: PlatformCommunity[] = clubs.map((c, i) => {
  const managed = managedCommunities.find((m) => m.slug === c.slug);
  return {
    id: `top-${i + 1}`,
    name: c.name,
    slug: c.slug,
    city: institution.city,
    category: c.category,
    shortDescription: c.summary,
    isActive: c.slug !== "cevre",
    admins: managed
      ? managed.admins.map(({ id, fullName, grants }) => ({
          id,
          fullName,
          permissions: grants.map((g) => ({
            permission: g.permission,
            source:
              g.grantedBy === null
                ? ("PLATFORM" as const)
                : managed.admins.some((a) => a.id === g.grantedBy)
                  ? ("ADMIN" as const)
                  : ("FORMER_ADMIN" as const),
          })),
        }))
      : people(1 + (i % 3), i * 4 + 1).map((fullName, k) => ({
          id: `top-${i + 1}-y${k + 1}`,
          fullName,
          permissions: allFromPlatform,
        })),
  };
});

export const openingRequests: OpeningRequest[] = [
  {
    id: "tlp-1",
    requestedAt: "2026-12-07",
    status: "PENDING",
    community: "Gökyüzü Gözlem Topluluğu",
    category: "Teknoloji",
    about: "Teleskopla gözlem geceleri yapıyor, başlangıç seviyesinde astronomi anlatıyoruz.",
    plans: "Aralık sonunda Geminid sonrası gözlem gecesi, baharda teleskop kullanma atölyesi.",
    members: 34,
    school: institution.name,
    official: "Evet, 2023'ten beri kayıtlı",
    advisor: "Var: S. Tuncel",
    fullName: "Kaan B.",
    role: "Başkan",
    email: "kaan@ornek.com",
  },
  {
    id: "tlp-2",
    requestedAt: "2026-12-09",
    status: "PENDING",
    community: "Seramik Atölyesi",
    category: "Sanat ve kültür",
    about: "Haftada bir el yapımı seramik. Çamur ve fırın Güzel Sanatlar Bölümü'nden.",
    plans: "Dönem sonu sergisi.",
    members: 11,
    school: institution.name,
    official: "Henüz değil",
    advisor: "Henüz yok",
    fullName: "Duru N.",
    role: "Kurucu üye",
    email: "duru@ornek.com",
  },
];
