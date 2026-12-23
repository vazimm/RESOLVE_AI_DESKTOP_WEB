import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App';
import './styles/mobile.css';
import { initializeStorage } from './utils/devSession';
import { withLocalDataLock } from './utils/storageUtils';

declare const __DEV_SERVER_SESSION_ID__: string | null;

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

const root = createRoot(rootElement);
void withLocalDataLock(() => initializeStorage(__DEV_SERVER_SESSION_ID__))
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  })
  .catch((error: unknown) => {
    console.error('Erro ao preparar armazenamento:', error);
    root.render(
      <p role="alert">Não foi possível preparar o armazenamento local.</p>
    );
  });
