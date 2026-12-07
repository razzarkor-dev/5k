import React from 'react';
import { createRoot } from 'react-dom/client';
// Rubik, self-hosted (works offline). Only the Hebrew + Latin subsets, weights 400–900.
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/hebrew-500.css';
import '@fontsource/rubik/hebrew-600.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/hebrew-800.css';
import '@fontsource/rubik/hebrew-900.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-600.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/latin-800.css';
import '@fontsource/rubik/latin-900.css';
import './styles/tokens.css';
import './styles/app.css';
import App from './App.jsx';

// A new version's service worker took over (it calls skipWaiting + clientsClaim) → reload once,
// so the update shows on this launch instead of the next one. Safe mid-workout: everything is
// autosaved and the timers are timestamp-based.
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller; // first install: no reload needed
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
