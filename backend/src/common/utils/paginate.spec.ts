import { paginate, skipTake } from './paginate.js';

describe('sayfalama', () => {
  it('skipTake sayfa ve boyuttan atlanacak kayıt sayısını hesaplar', () => {
    expect(skipTake({ page: 1, limit: 20 })).toEqual({ skip: 0, take: 20 });
    expect(skipTake({ page: 3, limit: 20 })).toEqual({ skip: 40, take: 20 });
  });

  it('paginate yanıtı { items, meta } biçimine sokar', () => {
    expect(paginate(['a', 'b'], 57, { page: 2, limit: 2 })).toEqual({
      items: ['a', 'b'],
      meta: { page: 2, limit: 2, total: 57 },
    });
  });
});
