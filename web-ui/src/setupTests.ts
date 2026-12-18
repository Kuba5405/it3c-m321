// Gibt den Tests zusätzliche Prüfungen wie toBeInTheDocument().
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Räumt nach jedem Test die gerenderte Seite weg. Ohne das blieben die Komponenten aller früheren
// Tests im Dokument stehen, und ein Test fände jedes Element mehrfach.
afterEach(cleanup);
