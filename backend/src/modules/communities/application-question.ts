/**
 * Topluluğun başvuruda sorduğu sorular (plan 5.3, karar #1).
 * Bir topluluk 0 ile 5 arasında soru seçer; soruların hepsi zorunludur.
 */
export interface ApplicationQuestion {
  /** Sunucunun verdiği kimlik; cevaplar soruya bununla bağlanır. */
  id: string;
  text: string;
}

export const MAX_APPLICATION_QUESTIONS = 5;
export const APPLICATION_QUESTION_MAX_LENGTH = 200;
export const APPLICATION_ANSWER_MAX_LENGTH = 1000;
