import { connection } from "next/server";
import { Suspense } from "react";

async function Connection() {
  await connection();
  return null;
}

/*
  Başlığı istek anında okunan sayfaya konur. Sayfanın kendisi önceden üretilir; bu bileşen Next'e başlığın
  bilerek sonra geldiğini söyler, yoksa derleme hata verir. Ekrana bir şey çizmez.
*/
export function RequestTimeInfo() {
  return (
    <Suspense fallback={null}>
      <Connection />
    </Suspense>
  );
}
