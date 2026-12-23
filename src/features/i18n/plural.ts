type ArabicWords = { few: string; many: string; other?: string };

/** The Arabic noun that follows a written number: 3–10 plural, 11–99 accusative singular, otherwise singular. */
export function arabicWord(count: number, words: ArabicWords): string {
  const rule = new Intl.PluralRules("ar").select(count);
  return rule === "few" ? words.few : rule === "many" ? words.many : words.other ?? words.many;
}
/** A counted Arabic noun: "طابق واحد", "طابقان", "3 طوابق", "11 طابقًا". */
export function arabicCount(count: number, words: ArabicWords & { one: string; two: string }): string {
  return count === 1 ? words.one : count === 2 ? words.two : `${count} ${arabicWord(count, words)}`;
}
/** The word for "day" after a number: Arabic uses أيام for 3–10, يومًا for 11–99 (repeating every hundred), otherwise يوم. */
export function dayWord(count: number, locale: "ar" | "en"): string {
  if (locale === "ar") return arabicWord(count, { few: "أيام", many: "يومًا", other: "يوم" });
  return count === 1 ? "day" : "days";
}
