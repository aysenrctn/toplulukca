import { describeMailError } from './mail-error.js';

describe('describeMailError', () => {
  it('alıcıyı reddeden sunucu hatasından yalnızca kodları alır, adresi almaz', () => {
    const error = Object.assign(
      new Error(
        "Can't send mail - all recipients were rejected: 550 5.1.1 <kisi@example.com>: user unknown",
      ),
      { code: 'EENVELOPE', responseCode: 550, command: 'RCPT TO' },
    );

    const text = describeMailError(error);

    expect(text).toBe('tür=Error kod=EENVELOPE yanıt=550 komut=RCPT TO');
    expect(text).not.toContain('kisi@example.com');
  });

  it('kodu olmayan hatada yalnızca türü yazar', () => {
    expect(describeMailError(new TypeError('kisi@example.com'))).toBe(
      'tür=TypeError',
    );
  });

  it('hata nesnesi değilse içeriğini yazmaz', () => {
    expect(describeMailError('kisi@example.com')).toBe('tür=bilinmiyor');
    expect(describeMailError(null)).toBe('tür=bilinmiyor');
  });
});
