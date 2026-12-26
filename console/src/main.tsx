import '@fontsource-variable/geist-mono/wght.css';
import '@fontsource-variable/inter/wght.css';
import './ui/tokens.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { HttpApi } from './api/HttpApi';
import { RecordedApi, type Recording } from './api/RecordedApi';

const server: string = import.meta.env.VITE_API_URL ?? '';
const recorded = new RecordedApi(async () => (await import('./recorded/recording.json')).default as unknown as Recording);

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no root');
createRoot(root).render(
  <StrictMode>
    <App live={server ? new HttpApi(server) : null} recorded={recorded} />
  </StrictMode>,
);
