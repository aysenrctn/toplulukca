import { institution } from "./institution";

/*
  KVKK aydınlatma metninin henüz belli olmayan bilgileri (KAN-40, docs/kvkk-aydinlatma-metni.md).
  Boş alan sayfada "belirlenecek" diye işaretlenir. Alanların hepsi dolmadan ve `reviewed` true olmadan
  metin canlı derlemede yayımlanmaz: /kvkk 404 döner, alt bilgide ve kayıt formunda bağlantısı çıkmaz.
  `npm run dev`'de taslak olarak görünür.
*/
export const privacy = {
  /** Metin hukuki kontrolden geçti mi */
  reviewed: false as boolean,
  /** Son güncelleme tarihi, ör. "15 Ocak 2027" */
  updatedAt: "",
  /** Veri sorumlusunun adı ve adresi; cümlede "Verilerinden … sorumludur" diye geçer */
  controller: "",
  /** Sunucu sağlayıcısının adı ve ülkesi (KAN-42) */
  server: "",
  /** E-posta servisinin adı ve ülkesi (KAN-42) */
  mailService: "",
  /** Yurt dışına aktarımın dayanağını anlatan cümle (KVKK madde 9) */
  transfer: "",
  /** Yedeklerin saklama süresi, ör. "30 gün" */
  backups: "",
};

const complete = Boolean(
  privacy.updatedAt &&
    privacy.controller &&
    privacy.server &&
    privacy.mailService &&
    privacy.transfer &&
    privacy.backups &&
    institution.contactEmail,
);

export const PRIVACY_PUBLISHED = privacy.reviewed && complete;

/** Sayfa ve bağlantıları gösterilsin mi: yayımlandıysa her yerde, taslakken yalnızca geliştirmede */
export const PRIVACY_VISIBLE = PRIVACY_PUBLISHED || process.env.NODE_ENV !== "production";
