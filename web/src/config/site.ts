/*
  Sitenin kendi adresi. Takvim dosyasındaki ve paylaşılan bağlantılardaki adresler buradan üretilir;
  tarayıcının o an açık olan adresi kullanılmaz. Backend'in APP_URL'i ile aynı olmalı.
*/
export const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001").replace(/\/$/, "");

export const eventUrl = (slug: string) => `${appUrl}/e/${slug}`;
