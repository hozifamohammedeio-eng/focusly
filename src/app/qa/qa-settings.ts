/**
 * Local QA only: lets a fixture page pick language, theme and accent from the query string
 * (?lang=ar&theme=dark&accent=blue), so every combination can be reviewed without an account.
 * The fixture pages stay behind the same guard as /qa (development, Supabase unconfigured).
 */
type Query = { lang?: string | undefined; theme?: string | undefined; accent?: string | undefined };
type Settings = { locale: "en" | "ar"; theme: "light" | "dark" | "system"; accent: "violet" | "blue" | "green" | "orange" };

export function qaSettings<T extends Settings>(base: T, query: Query): T {
  return {
    ...base,
    locale: query.lang === "ar" ? "ar" : query.lang === "en" ? "en" : base.locale,
    theme: query.theme === "light" || query.theme === "dark" || query.theme === "system" ? query.theme : base.theme,
    accent: query.accent === "blue" || query.accent === "green" || query.accent === "orange" || query.accent === "violet" ? query.accent : base.accent,
  };
}
