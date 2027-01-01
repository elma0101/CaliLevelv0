import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// In the app, so that they are there without internet.
import '@fontsource-variable/big-shoulders-display';
import '@fontsource-variable/dm-sans/opsz.css';
import '@fontsource-variable/jetbrains-mono';
// Arabic. The browser reads it only when such a letter is shown.
import '@fontsource-variable/cairo';
import './index.css';
import {initI18n} from './i18n';

initI18n();
const show = () => createRoot(document.getElementById('root')!).render(<App />);

// Like the component page, a normal build does not contain the test language: e2e/build.spec.ts checks that.
if ((import.meta.env.DEV || import.meta.env.MODE === 'test-app') && new URLSearchParams(window.location.search).has('test-language')) {
  void import('./i18n/testLanguage').then(({showTestLanguage}) => {
    showTestLanguage();
    show();
  });
} else {
  show();
}
