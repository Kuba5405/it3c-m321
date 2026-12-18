import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// Startet React: hängt die Seite in das <div id="root"> aus index.html.
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('index.html hat kein Element mit der id "root"');
}
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
