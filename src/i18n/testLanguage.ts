/**
 * The test language: English from right to left, about 30 % longer, with every text in ⟦ ⟧.
 * A visible text without the marks was written directly in the code.
 * Only in `npm run dev` and in the test app, at `/?test-language`.
 */
import i18next from 'i18next';
import en from './locales/en';

const CODE = 'en-XB';
const FILLER = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor ';

export function toTestText(text: string): string {
  // Variables such as {{version}} stay as they are and do not count in the length.
  const length = text.replace(/\{\{.*?\}\}/g, '').length;
  const extra = Math.max(1, Math.ceil(length * 0.3) - 1);
  const filler = FILLER.repeat(Math.ceil(extra / FILLER.length)).slice(0, extra).trimEnd();
  return `⟦${text} ${filler}⟧`;
}

/** The same tree of texts, in the test language. */
export function toTestTexts(tree: object): object {
  return Object.fromEntries(Object.entries(tree).map(([key, value]) => [key, typeof value === 'string' ? toTestText(value) : toTestTexts(value as object)]));
}

export function showTestLanguage(): void {
  for (const [file, texts] of Object.entries(en)) i18next.addResourceBundle(CODE, file, toTestTexts(texts));
  void i18next.changeLanguage(CODE);
  document.documentElement.dir = 'rtl';
}
