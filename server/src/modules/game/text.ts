// Plain word matching for spoken input. Speech to text gives lower case words with little
// punctuation, so matching is on normalised word sequences, tolerant of a plural "s".

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/'s\b/g, 's')
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

const sameWord = (a: string, b: string) => a === b || a === `${b}s` || b === `${a}s`;

/** Index where `phrase` starts as a run of whole words in `text`, or -1. */
export function findPhrase(text: string[], phrase: string[], exact = false): number {
  if (!phrase.length || phrase.length > text.length) return -1;
  const same = exact ? (a: string, b: string) => a === b : sameWord;
  outer: for (let i = 0; i + phrase.length <= text.length; i += 1) {
    for (let j = 0; j < phrase.length; j += 1) if (!same(text[i + j], phrase[j])) continue outer;
    return i;
  }
  return -1;
}

export const mentions = (text: string[], phrase: string) => findPhrase(text, words(phrase)) >= 0;
export const mentionsAny = (text: string[], phrases: readonly string[]) => phrases.some((p) => mentions(text, p));
