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
/** A number of days: "يوم واحد", "يومان", "3 أيام", "11 يومًا", "100 يوم". In Arabic one and two are words, without a digit. */
export function dayCount(count: number, locale: "ar" | "en"): string {
  if (locale === "ar") return arabicCount(count, { one: "يوم واحد", two: "يومان", few: "أيام", many: "يومًا", other: "يوم" });
  return `${count} ${count === 1 ? "day" : "days"}`;
}
/** A number of minutes: "دقيقة واحدة", "دقيقتان", "3 دقائق", "11 دقيقة". */
export function minuteCount(count: number, locale: "ar" | "en"): string {
  if (locale === "ar") return arabicCount(count, { one: "دقيقة واحدة", two: "دقيقتان", few: "دقائق", many: "دقيقة" });
  return `${count} min`;
}
