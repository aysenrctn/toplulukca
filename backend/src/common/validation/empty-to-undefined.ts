/** `@Transform` için: boş bırakılan süzgeç (`?city=`) hiç gönderilmemiş sayılır. */
export const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;
