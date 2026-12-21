/** The word for "day" after a number: Arabic uses أيام only for 3–10 (and x03–x10), otherwise يوم. */
export function dayWord(count: number, locale: "ar" | "en"): string {
  if (locale === "ar") return new Intl.PluralRules("ar").select(count) === "few" ? "أيام" : "يوم";
  return count === 1 ? "day" : "days";
}
