export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const ACCENTS = ["violet", "blue", "green", "orange"] as const;
export type Accent = (typeof ACCENTS)[number];

/** The colours a student can pick, by stored name: emerald, blue, amber. A saved "green" is emerald too. */
export const ACCENT_CHOICES = ["violet", "blue", "orange"] as const satisfies readonly Accent[];
export const accentChoice = (accent: string): (typeof ACCENT_CHOICES)[number] => (accent === "blue" || accent === "orange" ? accent : "violet");
