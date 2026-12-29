/** Адрес служит ключом записи, поэтому сравниваем его без пробелов по краям и в нижнем регистре. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Та же проверка формата, что в firestore.rules. */
export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(value);
}
