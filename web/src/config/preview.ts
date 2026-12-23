/*
  Tasarım incelemesi: NEXT_PUBLIC_PREVIEW=1 ile (web/.env.local) backend olmadan sahte oturum ve
  önizleme düğmeleri açılır. Yalnızca `npm run dev`'de çalışır; canlı derlemede ayar yok sayılır.
*/
export const PREVIEW = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PREVIEW === "1";
