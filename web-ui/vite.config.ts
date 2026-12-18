import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Einstellungen für Vite (Bauen) und Vitest (Testen) in einer Datei.
export default defineConfig({
  plugins: [react()],
  test: {
    // jsdom ist ein nachgebauter Browser, damit die Tests Komponenten anzeigen können.
    environment: 'jsdom',
    // Wird vor jeder Testdatei einmal geladen (siehe src/setupTests.ts).
    setupFiles: ['./src/setupTests.ts'],
  },
});
