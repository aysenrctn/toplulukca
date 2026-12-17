import { buildCommunitySearchText } from './search-text.js';

describe('buildCommunitySearchText', () => {
  it('ad, şehir ve kategorinin görünen adını arama biçiminde birleştirir', () => {
    expect(
      buildCommunitySearchText({
        name: 'Çınar Işık Kulübü',
        city: 'İstanbul',
        category: 'sanat-kultur',
      }),
    ).toBe('cinar isik kulubu istanbul sanat ve kultur');
  });

  it('listede olmayan kategori metne girmez', () => {
    expect(
      buildCommunitySearchText({ name: 'Ad', city: 'Uşak', category: 'yok' }),
    ).toBe('ad usak');
  });
});
