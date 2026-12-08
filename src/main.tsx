import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerCampusServiceWorker } from './hooks/usePWA';

registerCampusServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
