import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline Service Worker immediately so all 3D assets & bundles work 100% offline
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
