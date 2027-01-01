import 'i18next';
import type en from './locales/en';

/** Types every key from the English files: a missing key fails `npm run lint`. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: typeof en;
  }
}
