import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App';
import { resetStorageForDevSession } from './utils/devSession';

declare const __DEV_SERVER_SESSION_ID__: string | null;

resetStorageForDevSession(__DEV_SERVER_SESSION_ID__);

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
