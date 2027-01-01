import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// In the app, so that they are there without internet.
import '@fontsource-variable/big-shoulders-display';
import '@fontsource-variable/dm-sans/opsz.css';
import '@fontsource-variable/jetbrains-mono';
// Arabic. The browser reads it only when such a letter is shown.
import '@fontsource-variable/cairo';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
