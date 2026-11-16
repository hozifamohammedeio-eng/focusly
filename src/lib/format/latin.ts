/**
 * Latin digits (1 2 3) in every language. Arabic locales default to Arabic-Indic
 * digits in Intl; appending the "nu-latn" Unicode extension keeps Arabic month
 * and day names but renders numbers with Latin digits. Use this for every
 * Intl.NumberFormat / Intl.DateTimeFormat that takes the UI locale.
 */
export function latinDigits(locale: string): string {
  return locale.includes("-u-") ? locale : `${locale}-u-nu-latn`;
}

export function formatNumber(locale: string, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(latinDigits(locale), options).format(value);
}
