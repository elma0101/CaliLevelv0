/** The words of the app: set-up, and the `lang` and `dir` of the page. */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';

/** The texts are in the bundle, so this is ready as soon as it returns. */
export function initI18n(): void {
  i18next.on('languageChanged', (code) => {
    document.documentElement.lang = code;
    document.documentElement.dir = i18next.dir(code);
  });
  void i18next.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    ns: Object.keys(en),
    defaultNS: 'common',
    resources: { en },
    initAsync: false,
    // React already escapes texts.
    interpolation: { escapeValue: false },
  });
}
