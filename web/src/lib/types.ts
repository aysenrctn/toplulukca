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
  requirement: string;
  frequency: string;
  room: string;
  board: { name: string; role: string }[];
  /** Kulübün başvuru soruları (en fazla MAX_QUESTIONS). Boşsa başvuruda yalnızca isteğe bağlı not istenir. */
  questions: ApplicationQuestion[];
  membership: Membership;
};

export type ApplicationQuestion = {
  id: string;
  text: string;
  required: boolean;
};

export type ApplicationStatus = "pending" | "approved" | "rejected";

/** Yöneticinin gördüğü başvuru. Yalnızca ad gösterilir (backend planı, karar #6). */
export type Application = {
  id: string;
  club: string;
  applicant: string;
  initials: string;
  appliedAt: string; // YYYY-MM-DD
  status: ApplicationStatus;
  decidedAt?: string;
  /**
   * Cevap, sorunun başvuru anındaki metniyle birlikte saklanır; kulüp soruları
   * sonradan değiştirse de eski başvuru okunur kalır.
   */
  answers: { question: string; answer: string }[];
  note?: string;
};

export type Event = {
  slug: string;
  title: string;
  club: string;
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  place: string;
  capacity?: number;
  registered: number;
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
  body: string;
  date: string;
  membersOnly?: boolean;
};
