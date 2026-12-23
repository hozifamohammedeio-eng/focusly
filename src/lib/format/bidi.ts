const OPEN = "\u2068", CLOSE = "\u2069";

/**
 * Text a person wrote (a title, a name) inside a sentence of ours. The two invisible marks keep its
 * own direction, so an English title cannot reorder an Arabic sentence, or the other way round.
 * In JSX use <bdi>; this is for plain strings (labels, options, messages).
 */
export const isolate = (text: string): string => `${OPEN}${text}${CLOSE}`;
/** The same text without the marks, for anything that is not shown on a screen. */
export const withoutIsolates = (text: string): string => text.replace(/[\u2066-\u2069]/gu, "");

/** Direction of the first letter, for controls that must cut a long title at its own end. */
export function textDirection(text: string): "rtl" | "ltr" | undefined {
  const letter = text.match(/\p{L}/u)?.[0];
  return letter ? /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(letter) ? "rtl" : "ltr" : undefined;
}
