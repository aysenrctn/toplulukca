/* Üst menü ve alt bilginin sayfaya göre değişen hâlleri */

// Giriş sayfaları tam ekrandır: kendi logosu ve dönüş bağlantısı vardır, üst menü ve alt bilgi gösterilmez.
export const isAuthPath = (path: string) => ["/giris", "/kayit", "/sifre-sifirla"].includes(path);

// Dalgalı başlıkla açılan sayfalar: en üstteyken üst menü saydamdır, pembe zemin arkasından geçer.
export const isWavePath = (path: string) =>
  ["/", "/topluluklar", "/topluluk-ac", "/bu-hafta"].includes(path) || path.startsWith("/k/") || path.startsWith("/e/");
