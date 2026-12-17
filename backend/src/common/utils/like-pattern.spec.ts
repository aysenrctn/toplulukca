import { containsPattern } from './like-pattern.js';

describe('containsPattern', () => {
  it('metni iki yandan % ile sarar', () => {
    expect(containsPattern('doga')).toBe('%doga%');
  });

  it('LIKE için özel anlamı olan karakterleri kaçışlar', () => {
    expect(containsPattern('100%')).toBe('%100\\%%');
    expect(containsPattern('a_b')).toBe('%a\\_b%');
    expect(containsPattern('a\\b')).toBe('%a\\\\b%');
  });
});
