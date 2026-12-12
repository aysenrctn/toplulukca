export interface PageQuery {
  page: number;
  limit: number;
}

export interface Paginated<T> {
  items: T[];
  meta: { page: number; limit: number; total: number };
}

/** Sorgu için: `repo.find({ ...skipTake(query) })` ya da `qb.skip(skip).take(take)`. */
export function skipTake({ page, limit }: PageQuery): {
  skip: number;
  take: number;
} {
  return { skip: (page - 1) * limit, take: limit };
}

/** Liste yanıtının tek biçimi (plan 6): `{ items, meta: { page, limit, total } }`. */
export function paginate<T>(
  items: T[],
  total: number,
  { page, limit }: PageQuery,
): Paginated<T> {
  return { items, meta: { page, limit, total } };
}
