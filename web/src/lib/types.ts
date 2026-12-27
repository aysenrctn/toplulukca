// Alan türleri. Backend API sözleşmesi netleşince ona göre güncellenecek.

export type Tint =
  | "pink"
  | "peach"
  | "sage"
  | "butter"
  | "lilac"
  | "coral"
  | "mint"
  | "sand";

export type Membership = "none" | "pending" | "member" | "rejected" | "admin";
export type Registration = "none" | "registered";

export type Category =
  | "Teknoloji"
  | "Sanat ve kültür"
  | "Spor ve doğa"
  | "Sosyal sorumluluk"
  | "Kariyer"
  | "Denizcilik";

export type Club = {
  slug: string;
  name: string;
  short: string;
  initials: string;
  tint: Tint;
  category: Category;
  members: number;
  summary: string;
  about: string[];
  /** Kimler katılabilir (backend: audience) */
  requirement?: string;
  joinCondition?: string;
  frequency?: string;
  /** Backend'de yok; yalnızca örnek veride */
  room?: string;
  /** Topluluğun başvuru soruları (0-5, hepsi zorunlu; karar #1). Boşsa başvuru soru sormadan gönderilir. */
  questions: ApplicationQuestion[];
  membership: Membership;
  // Başvuru bekliyorsa gönderildiği gün (backend: viewer.appliedAt).
  appliedAt?: string; // YYYY-MM-DD
};

/** Listelerde görünen kısmı */
export type ClubSummary = Pick<
  Club,
  "slug" | "name" | "short" | "initials" | "tint" | "category" | "members" | "summary" | "membership"
>;

/** Kişinin bir topluluktaki başvurusu ya da üyeliği (Hesabım) */
export type MyMembership = Pick<Club, "slug" | "short" | "initials" | "tint" | "membership" | "appliedAt"> & {
  /** Pasif topluluğun sayfası açılmaz; bağlantı verilmez */
  inactive?: boolean;
};

export type ApplicationQuestion = { id: string; text: string };

/** Etkinlik sayfasında ve listelerde topluluğun görünen kısmı */
export type EventClub = Pick<Club, "slug" | "name" | "short" | "initials" | "tint">;

export type Event = {
  slug: string;
  title: string;
  club: string;
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  /** Etkinlik başka bir gün bitiyorsa o gün */
  endDate?: string; // YYYY-MM-DD
  // Üyelere özel etkinlikte üye olmayana gönderilmez.
  place?: string;
  online?: boolean;
  /** Çevrim içi etkinliğin bağlantısı; yalnızca kayıtlı kişiye ve yöneticiye gelir */
  onlineUrl?: string;
  /** Kalan yer; sınırsızsa yok. Kontenjan ve kayıt sayısı herkese açık yanıtta dönmez (karar #23). */
  left?: number;
  /** Son kayıt günü (o gün dahil); yoksa etkinlik başlayana kadar açık */
  registrationDeadline?: string; // YYYY-MM-DD
  registrationDeadlineTime?: string;
  membersOnly?: boolean;
  cancelled?: boolean;
  cancelReason?: string;
  description: string[];
  program?: { time: string; text: string }[];
  bring?: string;
  registration: Registration;
};

export type Announcement = {
  id: string;
  club: string;
  title: string;
  // Üyelere özel duyuruda üye olmayana gönderilmez.
  body?: string;
  date: string;
  membersOnly?: boolean;
};

/** Topluluk sayfasındaki duyurular */
export type ClubNews = {
  items: Announcement[];
  /** Kişinin göremediği üyelere özel duyuru sayısı */
  hidden: number;
};

export type Notification = {
  id: string;
  text: string;
  /** Bildirim yanıtında topluluğun rengi yok; bilinmiyorsa işaret nötr olur */
  club: Pick<Club, "initials"> & { tint?: Tint };
  href: string;
  date: string;
  read: boolean;
};

export type CurrentUser = {
  /** Platform paneli yalnızca ona gösterilir */
  platformAdmin?: boolean;
  name: string;
  initials: string;
  email: string;
  /** Doğrulanmamış kullanıcı başvuru ve kayıt yapamaz (karar #11) */
  emailVerified: boolean;
  /** Bildirimler e-postayla da gelsin mi; site içi bildirimler her zaman açıktır */
  emailNotifications: boolean;
};

/** Hesabım'daki etkinlik kaydı */
export type MyRegistration = Pick<Event, "slug" | "title" | "date" | "start" | "end" | "endDate" | "place" | "online" | "cancelled"> & {
  club: Pick<EventClub, "short">;
  /** Topluluk kapatılmış: etkinliğin sayfası açılmaz */
  inactive?: boolean;
  /** Başlamış: kayıt artık iptal edilemez */
  started?: boolean;
  /** Son kayıt anı geçmiş: iptal edilirse geri dönülemez */
  closed?: boolean;
};

export type EventPhase = "cancelled" | "past" | "ongoing" | "closed" | "open";

/** Listelerdeki etkinlik. Açıklama ve program yalnızca etkinlik sayfasında gelir. */
export type ListedEvent = Pick<
  Event,
  "slug" | "title" | "date" | "start" | "end" | "endDate" | "place" | "online" | "left" | "membersOnly" | "registration"
> & { club: EventClub; phase: EventPhase };
