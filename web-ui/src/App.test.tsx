import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

// Die Wurzel der Seite zeigt die Anmeldung oder den Chat (Spezifikation 4.1). Jeder Test beginnt mit
// einem leeren sessionStorage, so wie ein frisch geöffneter Tab.
describe('App', () => {
  // Leert den Speicher vor jedem Test, damit sich die Tests nicht beeinflussen.
  beforeEach(() => {
    sessionStorage.clear();
  });

  // Ohne gespeicherten Namen sieht die Person zuerst die Anmeldung mit dem Titel.
  it('shows the title Gadu Chat and the login when there is no name yet', () => {
    render(<App />);

    expect(screen.getByText('Gadu Chat')).toBeInTheDocument();
    expect(screen.getByLabelText('Dein Name:')).toBeInTheDocument();
    expect(screen.queryByTestId('chat-screen')).not.toBeInTheDocument();
  });

  // Nach «Anmelden» steht der Name im sessionStorage, und die Seite zeigt den Chat statt der Anmeldung.
  it('stores the name and shows the chat after the login', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText('Dein Name:'), { target: { value: '  Anna  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(sessionStorage.getItem('senderName')).toBe('Anna');
    expect(screen.getByTestId('chat-screen')).toBeInTheDocument();
    expect(screen.queryByLabelText('Dein Name:')).not.toBeInTheDocument();
  });

  // Steht schon ein Name im sessionStorage (Neuladen des Tabs), überspringt die Seite die Anmeldung.
  it('shows the chat directly when a name is already stored', () => {
    sessionStorage.setItem('senderName', 'Anna');

    render(<App />);

    expect(screen.getByTestId('chat-screen')).toBeInTheDocument();
    expect(screen.queryByLabelText('Dein Name:')).not.toBeInTheDocument();
  });
});
