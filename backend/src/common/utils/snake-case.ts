/**
 * camelCase ya da PascalCase metni snake_case'e çevirir.
 * Örnek: `passwordHash` → `password_hash`, `onlineURLText` → `online_url_text`.
 *
 * Sütun adları bu fonksiyondan üretildiği için davranışı değişirse veritabanı
 * şeması da değişir; bu yüzden TypeORM'un iç dosyasına bağlı kalmak yerine burada durur.
 */
export function snakeCase(text: string): string {
  return (
    text
      // ABc -> A_Bc
      .replace(/([A-Z])([A-Z])([a-z])/g, '$1_$2$3')
      // aC -> a_C
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .toLowerCase()
  );
}
