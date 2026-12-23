import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';
import './lib/install'; // early, so the browser's install offer isn't missed
import {applyTheme} from './lib/theme';
import {reloadForUpdate} from './lib/update';

// Part of the site failed to download (usually: a new version came out while this page was open).
// (A tick later: what the page can do without marks its error `optional` first, components/katexLoad.)
window.addEventListener('vite:preloadError', (e) => setTimeout(() => (e.payload as Error & {optional?: boolean})?.optional || reloadForUpdate()));
applyTheme();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
