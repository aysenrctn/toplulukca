import type { City } from "./cities";
import type { Category, Tint } from "./types";

/* Yönetim panelinin türleri. Adlar ve değerler backend planıyla aynıdır (docs/backend-plan.md 3.4, 7.4-7.10). */

export type Permission = "MEMBERS" | "EVENTS" | "ANNOUNCEMENTS" | "COMMUNITY" | "ADMINS";

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";
/** Yalnızca ad görünür; e-posta ve telefon yöneticiye dönmez. Soru, başvuru anındaki metniyle saklanır. */
export type Application = {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  decidedAt?: string;
  fullName: string;
  answers: { questionId: string; question: string; answer: string }[];
};

export type Member = { id: string; fullName: string; role: "MEMBER" | "ADMIN"; joinedAt: string };

export type Visibility = "PUBLIC" | "MEMBERS_ONLY";

export type EventRegistration = { id: string; fullName: string; attended: boolean | null };
/** Saat etkinliğin yerel saatidir (Europe/Istanbul), "HH:MM" */
export type ProgramStep = { time: string; text: string };

export type AdminEvent = {
  id: string;
  title: string;
  description: string;
  date: string;
  start: string;
  /** Bitiş günü; boşsa aynı gün */
  endDate?: string;
  end: string;
  locationType: "IN_PERSON" | "ONLINE";
  /** Yüz yüze ise yer, çevrim içi ise bağlantı */
  location: string;
  capacity: number | null;
  registrationRule: "OPEN" | "MEMBERS_ONLY";
  registrationDeadline: string;
  /** "Yanına alman gerekenler"; boşsa "" (backend null) */
  bring: string;
  /** Program adımları, saatler artan sırada; yoksa boş liste (backend null) */
  program: ProgramStep[];
  status: "DRAFT" | "PUBLISHED" | "CANCELLED";
  cancelReason?: string;
  registrations: EventRegistration[];
};

/** Bugüne göre: gelecek gün, bugün ama başlamadı, sürüyor, bitti */
export type EventPhase = "UPCOMING" | "TODAY" | "ONGOING" | "PAST";
/** Listede ve formda görünen etkinlik; kayıtlı kişiler yalnızca kayıt sayfasında okunur */
export type PanelEvent = Omit<AdminEvent, "registrations"> & { registered: number; phase: EventPhase };

export type AdminAnnouncement = {
  id: string;
  title: string;
  content: string;
  visibility: Visibility;
  status: "PUBLISHED" | "UNPUBLISHED";
  publishedAt: string;
};

/** `grantedBy`: izni veren üyenin kimliği; null ise platform yöneticisi verdi. */
export type Grant = { permission: Permission; grantedBy: string | null };
/** `id` üyelik kimliğidir (Member.id ile aynı). */
export type Admin = { id: string; fullName: string; grants: Grant[] };

export type CommunityPage = {
  shortDescription: string;
  description: string;
  category: Category;
  brandColor: Tint;
  /** Topluluk sayfasındaki "Kimler katılabilir" */
  audience: string;
  joinCondition: string;
  meetingFrequency: string;
};

/** Oturumdaki kişinin yönettiği topluluk ve oradaki izinleri (/me/managed-communities) */
export type PanelCommunity = {
  slug: string;
  name: string;
  short: string;
  permissions: Permission[];
  /** Pasif topluluğun sayfası açılmaz ama paneli açılır */
  inactive?: boolean;
};

/** Örnek veri: topluluğun panelde görünen her şeyi. Bölümler bağlandıkça kalkacak. */
export type ManagedCommunity = PanelCommunity & {
  /** Oturumdaki kişinin bu topluluktaki üyelik kimliği */
  me: string;
  page: CommunityPage;
  questions: { id: string; text: string }[];
  applications: Application[];
  members: Member[];
  admins: Admin[];
  events: AdminEvent[];
  announcements: AdminAnnouncement[];
};

/** İzni kim verdi: platform, topluluğun yöneticisi ya da artık yönetici olmayan biri (plan 3.4) */
export type PermissionSource = "PLATFORM" | "ADMIN" | "FORMER_ADMIN";
/** `id` kullanıcı kimliğidir (üyelik kimliği değil). */
export type PlatformAdmin = {
  id: string;
  fullName: string;
  permissions: { permission: Permission; source: PermissionSource }[];
};

/* Platform yöneticisi: topluluğun özel verisi (cevaplar, üyeler, kayıtlar) burada hiç yoktur. */
export type PlatformCommunity = {
  id: string;
  name: string;
  slug: string;
  city: City;
  category: Category;
  shortDescription: string;
  isActive: boolean;
  admins: PlatformAdmin[];
};

export type OpeningRequest = {
  id: string;
  requestedAt: string;
  status: "PENDING" | "OPENED" | "REJECTED";
  community: string;
  category: Category;
  about: string;
  plans: string;
  members: number;
  school: string;
  official: string;
  advisor: string;
  fullName: string;
  role: string;
  email: string;
};
