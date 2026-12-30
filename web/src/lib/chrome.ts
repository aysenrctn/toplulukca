/* Üst menü ve alt bilginin sayfaya göre değişen hâlleri */

// Giriş sayfaları tam ekrandır: kendi logosu ve dönüş bağlantısı vardır, üst menü ve alt bilgi gösterilmez.
export const isAuthPath = (path: string) => ["/giris", "/kayit", "/sifre-sifirla", "/eposta-dogrula"].includes(path);

// Yönetim panellerinin kendi üst çubuğu vardır; sitenin menüsü ve alt bilgisi gösterilmez.
export const isAdminPath = (path: string) => /^\/(yonetim|platform)(\/|$)/.test(path);

// Dalgalı başlıkla açılan sayfalar: en üstteyken üst menü saydamdır, pembe zemin arkasından geçer.
export const isWavePath = (path: string) =>
  ["/", "/topluluklar", "/topluluk-ac", "/bu-hafta", "/bildirim-ayarlari", "/hesabim", "/hesap-bilgileri", "/kvkk", "/kullanim-kosullari"].includes(path) || path.startsWith("/k/") || path.startsWith("/e/");
