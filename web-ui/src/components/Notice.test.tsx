import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Notice from './Notice';

// Eine Meldung der Seite (Spezifikation 2.7): ein kurzer Text an einer festen Stelle.
describe('Notice', () => {
  // Der Text steht wörtlich da.
  it('shows the given text', () => {
    render(<Notice text="Verbindung weg, verbinde neu …" />);

    expect(screen.getByText('Verbindung weg, verbinde neu …')).toBeInTheDocument();
  });

  // Die Meldung ist als Hinweis gekennzeichnet, damit Vorlese-Programme sie ansagen.
  it('is marked as an alert', () => {
    render(<Notice text="Etwas ist schiefgelaufen." />);

    expect(screen.getByRole('alert')).toHaveTextContent('Etwas ist schiefgelaufen.');
  });
});
