import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import LoginScreen from './LoginScreen';

// Die Funktion, die LoginScreen für den fertigen Namen bekommt.
type LoginHandler = (senderName: string) => void;

// Die Anmeldung (Spezifikation 4.1): Namensfeld und Knopf «Anmelden». Die Tests prüfen die Regeln
// für den Namen, ohne den Chat zu brauchen: LoginScreen meldet den fertigen Namen nur über onLogin.
describe('LoginScreen', () => {
  let onLogin: Mock<LoginHandler>;

  // Baut vor jedem Test die Anmeldung neu, mit einem Spion für onLogin.
  beforeEach(() => {
    onLogin = vi.fn<LoginHandler>();
    render(<LoginScreen onLogin={onLogin} />);
  });

  // Tippt einen Namen ins Feld.
  function typeName(name: string) {
    const input = screen.getByLabelText('Dein Name:');
    fireEvent.change(input, { target: { value: name } });
  }

  // Ein leerer Name lässt sich nicht abschicken: Der Knopf ist gesperrt.
  it('disables the button while the name is empty', () => {
    expect(screen.getByRole('button', { name: 'Anmelden' })).toBeDisabled();
  });

  // Ein Name nur aus Leerzeichen zählt nach dem Abschneiden als leer.
  it('disables the button while the name is only spaces', () => {
    typeName('     ');

    expect(screen.getByRole('button', { name: 'Anmelden' })).toBeDisabled();
  });

  // Mit einem richtigen Namen ist der Knopf frei.
  it('enables the button once there is a name', () => {
    typeName('Anna');

    expect(screen.getByRole('button', { name: 'Anmelden' })).toBeEnabled();
  });

  // Das Feld nimmt nicht mehr als 30 Zeichen an.
  it('accepts at most 30 characters in the field', () => {
    expect(screen.getByLabelText('Dein Name:')).toHaveAttribute('maxlength', '30');
  });

  // Leerzeichen am Anfang und am Ende werden abgeschnitten, bevor der Name gilt.
  it('trims spaces at the start and the end of the name', () => {
    typeName('   Anna   ');

    fireEvent.submit(screen.getByRole('form', { name: 'Anmeldung' }));

    expect(onLogin).toHaveBeenCalledWith('Anna');
  });

  // Der Klick auf «Anmelden» meldet den Namen genau einmal.
  it('reports the name once when the button is clicked', () => {
    typeName('Anna');

    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(onLogin).toHaveBeenCalledWith('Anna');
  });

  // Die Eingabetaste schickt das Formular ab. Bei leerem Namen darf sie nichts bewirken.
  it('ignores the enter key while the name is empty', () => {
    fireEvent.submit(screen.getByRole('form', { name: 'Anmeldung' }));

    expect(onLogin).not.toHaveBeenCalled();
  });

  // Auch bei einem Namen nur aus Leerzeichen bewirkt die Eingabetaste nichts.
  it('ignores the enter key while the name is only spaces', () => {
    typeName('   ');

    fireEvent.submit(screen.getByRole('form', { name: 'Anmeldung' }));

    expect(onLogin).not.toHaveBeenCalled();
  });
});
