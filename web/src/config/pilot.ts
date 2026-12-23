/*
  Pilot ayarları.
  Topluluk açma talebi (KAN-39, karar #25): pilotta form yerine iletişim adresi gösterilir, topluluğu platform
  yöneticisi elle açar. Formun backend'de karşılığı yok; true yapılmadan önce uç yazılmalı.
  Kapalıyken /topluluk-ac formu, paneldeki "Açılma talepleri" bölümü ve /platform/talepler sayfası yoktur.
*/
export const COMMUNITY_REQUESTS: boolean = false;
