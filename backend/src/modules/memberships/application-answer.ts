/**
 * Başvurudaki bir cevap (plan 5.4, karar #1). Sorunun başvuru anındaki metni cevapla
 * birlikte saklanır: topluluk sorularını sonradan değiştirse de eski başvuru doğru okunur.
 */
export interface ApplicationAnswer {
  questionId: string;
  question: string;
  answer: string;
}
