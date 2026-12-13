/**
 * Gönderim hatasını loga yazılabilecek hâle getirir: yalnızca hata türü ve kodları.
 *
 * Hatanın mesajı ve stack'i loga yazılmaz. Gerçek posta sunucusu alıcıyı reddettiğinde
 * nodemailer'ın mesajı alıcı adresini içerir (ör. "550 5.1.1 <kisi@example.com>: user unknown");
 * mesaj yazılırsa "loga e-posta adresi yazılmaz" sözü tutmaz.
 */
export function describeMailError(error: unknown): string {
  if (typeof error !== 'object' || error === null) return 'tür=bilinmiyor';

  const { name, code, responseCode, command } = error as {
    name?: unknown;
    code?: unknown;
    responseCode?: unknown;
    command?: unknown;
  };
  const parts: string[] = [];
  if (typeof name === 'string') parts.push(`tür=${name}`);
  if (typeof code === 'string') parts.push(`kod=${code}`);
  if (typeof responseCode === 'number') parts.push(`yanıt=${responseCode}`);
  if (typeof command === 'string') parts.push(`komut=${command}`);
  return parts.length > 0 ? parts.join(' ') : 'tür=bilinmiyor';
}
