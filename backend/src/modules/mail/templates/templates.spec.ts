import { mailTemplates } from './index.js';
import { escapeHtml, renderLayout } from './layout.js';

describe('e-posta şablonları', () => {
  const link = 'https://toplulukca.example/sifre-sifirla?token=abc&x=1';

  it("password-reset: bağlantı ve süre hem düz metinde hem HTML'de yer alır", () => {
    const mail = mailTemplates['password-reset']({
      fullName: 'Ayşe Yılmaz',
      link,
      validForHours: 1,
    });

    expect(mail.text).toContain('Merhaba Ayşe Yılmaz,');
    expect(mail.text).toContain(link);
    expect(mail.text).toContain('1 saat geçerlidir');
    expect(mail.html).toContain(
      'href="https://toplulukca.example/sifre-sifirla?token=abc&amp;x=1"',
    );
    expect(mail.html).toContain('Şifremi sıfırla');
  });

  it('email-verification: bağlantı ve süre yer alır', () => {
    const mail = mailTemplates['email-verification']({
      fullName: 'Ali',
      link: 'https://toplulukca.example/eposta-dogrula?token=abc',
      validForHours: 24,
    });

    expect(mail.text).toContain(
      'https://toplulukca.example/eposta-dogrula?token=abc',
    );
    expect(mail.text).toContain('24 saat geçerlidir');
    expect(mail.html).toContain('E-posta adresimi doğrula');
  });

  it('kullanıcının yazdığı ad HTML olarak çalışmaz', () => {
    const mail = mailTemplates['password-reset']({
      fullName: '<img src=x onerror=alert(1)> "Ali" & \'Veli\'',
      link,
      validForHours: 1,
    });

    expect(mail.html).not.toContain('<img');
    expect(mail.html).toContain(
      '&lt;img src=x onerror=alert(1)&gt; &quot;Ali&quot; &amp; &#39;Veli&#39;',
    );
    // Düz metin sürümü olduğu gibi kalır.
    expect(mail.text).toContain('<img src=x onerror=alert(1)>');
  });

  it('bağlantı adresi HTML niteliğinden dışarı taşamaz', () => {
    const mail = renderLayout({
      paragraphs: [],
      action: { label: 'Aç', url: 'https://x.example/?a="><script>1</script>' },
    });

    expect(mail.html).not.toContain('<script>');
  });

  it('ad yoksa yalnızca "Merhaba," yazar', () => {
    expect(renderLayout({ paragraphs: ['Deneme'] }).text).toMatch(
      /^Merhaba,\n/,
    );
  });

  it('escapeHtml beş özel karakteri de çevirir', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });
});
