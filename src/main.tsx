import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AccessProvider } from './contexts/AccessContext.tsx';
import { MusicProvider } from './contexts/MusicContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AccessProvider>
      <MusicProvider>
        <App />
      </MusicProvider>
    </AccessProvider>
  </ErrorBoundary>,
);
