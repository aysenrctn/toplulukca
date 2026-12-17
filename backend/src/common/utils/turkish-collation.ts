/**
 * PostgreSQL'in ICU ile gelen Türkçe sıralaması (postgres:17-alpine imajında hazır).
 * Ada göre sıralanan sorgularda kullanılır (plan 6): `ORDER BY name COLLATE "tr-x-icu"`.
 */
export const TURKISH_COLLATION = 'tr-x-icu';
