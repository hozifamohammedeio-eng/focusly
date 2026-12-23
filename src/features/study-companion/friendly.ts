import { dateAdd } from "@/features/planning/logic";
import type { Locale } from "./model";

const tag = (locale: Locale) => locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
const near = (day: string, today: string) => day === today ? 0 : day === dateAdd(today, 1) ? 1 : day === dateAdd(today, -1) ? -1 : null;

/** "Today", "Tomorrow", "Yesterday", or "23 ديسمبر" / "December 23"; the year only when it is another one. */
export function friendlyDay(day: string, locale: Locale, today: string): string {
  const step = near(day, today);
  if (step !== null) return (locale === "ar" ? { 0: "اليوم", 1: "غدًا", [-1]: "أمس" } : { 0: "Today", 1: "Tomorrow", [-1]: "Yesterday" })[step]!;
  return new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "long", timeZone: "UTC", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const }) })
    .format(new Date(`${day}T12:00:00Z`));
}

/** "15:30" as the app shows every other time: "3:30 م" / "3:30 PM". */
export const friendlyTime = (time: string, locale: Locale): string =>
  new Intl.DateTimeFormat(tag(locale), { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(`2026-01-01T${time}:00Z`));

/** A whole message or detail line: stored dates and times become words. What a person wrote (between isolates) is left alone. */
export function friendlyText(text: string, locale: Locale, today: string): string {
  return text.split(/(\u2068[^\u2069]*\u2069)/u).map(part => {
    if (part.startsWith("\u2068")) return part;
    return part
      // "(2026-12-23، اليوم)": the word is already there.
      .replace(/(\d{4}-\d{2}-\d{2})([،,] )(اليوم|today)(?=\))/gu, (all, day: string, _comma, word: string) => day === today ? word : all)
      // "يوم D" and "on D" take a different form next to today.
      .replace(/(^|[\s(])(ليوم|يوم|on|for) (\d{4}-\d{2}-\d{2})(?!\d)/gu, (_all, before: string, word: string, day: string) => {
        const step = near(day, today), label = friendlyDay(day, locale, today);
        if (step === null) return `${before}${word} ${label}`;
        if (word === "ليوم") return `${before}${step === 0 ? "لليوم" : step === 1 ? "ليوم الغد" : "ليوم أمس"}`;
        return `${before}${word === "for" ? "for " : ""}${label.toLowerCase()}`;
      })
      .replace(/(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)/gu, day => friendlyDay(day, locale, today))
      .replace(/(?<![\d:])([01]\d|2[0-3]):([0-5]\d)(?![\d:])/gu, time => friendlyTime(time, locale));
  }).join("");
}
