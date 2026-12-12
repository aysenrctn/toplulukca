export interface RenderedMail {
  /** Düz metin sürümü; HTML göstermeyen posta programları bunu gösterir. */
  text: string;
  html: string;
}

export interface MailLayout {
  /** Selamlamadaki ad; boşsa "Merhaba," yazılır. */
  fullName?: string;
  paragraphs: string[];
  /** Tıklanacak bağlantı (düğme olarak gösterilir, altına adresi de yazılır). */
  action?: { label: string; url: string };
  /** Bağlantıdan sonra gelen, daha küçük yazılan notlar. */
  notes?: string[];
}

/** Kullanıcıdan gelen metin (ad, topluluk adı) HTML'e yazılmadan önce buradan geçer. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Bütün e-postaların ortak görünümü: düz metin + sade HTML (plan 7.13). */
export function renderLayout(layout: MailLayout): RenderedMail {
  const greeting = layout.fullName ? `Merhaba ${layout.fullName},` : 'Merhaba,';
  const notes = layout.notes ?? [];

  const text = [
    greeting,
    ...layout.paragraphs,
    ...(layout.action ? [`${layout.action.label}:\n${layout.action.url}`] : []),
    ...notes,
    'Toplulukça',
  ].join('\n\n');

  const paragraph = (content: string, style = '') =>
    `<p style="margin:0 0 16px;${style}">${content}</p>`;
  const action = layout.action
    ? [
        paragraph(
          `<a href="${escapeHtml(layout.action.url)}" style="display:inline-block;padding:10px 18px;background:#1f5f4a;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(layout.action.label)}</a>`,
        ),
        paragraph(
          `Düğme çalışmazsa bu adresi tarayıcınıza yapıştırın:<br>${escapeHtml(layout.action.url)}`,
          'font-size:13px;color:#555555;word-break:break-all;',
        ),
      ]
    : [];

  const html = [
    '<!doctype html>',
    '<html lang="tr"><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#1c1c1c;">',
    '<div style="max-width:520px;">',
    paragraph(escapeHtml(greeting)),
    ...layout.paragraphs.map((content) => paragraph(escapeHtml(content))),
    ...action,
    ...notes.map((content) =>
      paragraph(escapeHtml(content), 'font-size:13px;color:#555555;'),
    ),
    paragraph('Toplulukça', 'margin-top:24px;color:#555555;'),
    '</div>',
    '</body></html>',
  ].join('\n');

  return { text, html };
}
