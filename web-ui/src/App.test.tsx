import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

// Erster Test des Gerüsts: Zeigt die Seite ihren Titel? Er beweist, dass Vite, Vitest,
// jsdom und React zusammenspielen, bevor Code von Bedeutung darauf liegt.
describe('App', () => {
  it('shows the title Gadu Chat', () => {
    render(<App />);

    expect(screen.getByText('Gadu Chat')).toBeInTheDocument();
  });
});
