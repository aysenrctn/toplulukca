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

export type Event = {
  id: string;
  slug: string;
  title: string;
  club: string;
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  // Üyelere özel etkinlikte üye olmayana gönderilmez.
  place?: string;
  capacity?: number;
  registered: number;
  /** Son kayıt günü (o gün dahil); yoksa etkinlik başlayana kadar açık */
  registrationDeadline?: string; // YYYY-MM-DD
  membersOnly?: boolean;
  cancelled?: boolean;
  description: string[];
  program?: { time: string; text: string }[];
  bring?: string;
  registration: Registration;
};

export type Announcement = {
  club: string;
  title: string;
  // Üyelere özel duyuruda üye olmayana gönderilmez.
  body?: string;
  date: string;
  membersOnly?: boolean;
};

export type Notification = {
  id: string;
  text: string;
  club: Pick<Club, "initials" | "tint">;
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
};
