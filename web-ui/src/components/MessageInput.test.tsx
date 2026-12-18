import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendMessage } from '../api';
import type { SendResult } from '../api';
import MessageInput from './MessageInput';

// Ersetzt api.ts durch Attrappen: Die Tests schicken nichts ans Netz und bestimmen selbst, was
// sendMessage zurückgibt.
vi.mock('../api');

const ROOM_ID = '00000000-0000-4000-8000-000000000001';
const SENDER_ID = 'own-sender-id';
const SENDER_NAME = 'Anna';

// Die Texte der Meldungen A und B, wörtlich aus Spezifikation 2.7. Absichtlich nicht aus dem
// Code übernommen: Ein Tippfehler im Code soll auffallen.
const NOTICE_A = 'Der Server hat die Nachricht abgelehnt. Dein Text bleibt stehen, versuche es noch einmal.';
const NOTICE_B =
  'Der Chat-Dienst antwortet gerade nicht. Deine Nachricht wurde nicht gesendet. Versuche es in ein paar Sekunden noch einmal.';

// Tippt einen Text ins Eingabefeld.
function typeText(text: string) {
  const input = screen.getByPlaceholderText('Schreib eine Nachricht …');
  fireEvent.change(input, { target: { value: text } });
}

// Gibt den Senden-Knopf zurück.
function findSendButton(): HTMLElement {
  return screen.getByRole('button', { name: '->' });
}

// Löst das Absenden des Formulars aus, so wie es die Eingabetaste tut.
function pressEnter() {
  fireEvent.submit(screen.getByRole('form', { name: 'Nachricht senden' }));
}

// Lässt die wartenden Antworten des Tests durchlaufen.
async function waitForPromises() {
  await Promise.resolve();
}

// Klickt auf «->» und wartet, bis die Antwort von sendMessage verarbeitet ist.
async function clickSendAndWait() {
  fireEvent.click(findSendButton());
  await act(waitForPromises);
}

// Das Eingabefeld mit Knopf, Zähler und den Meldungen A und B (Spezifikation 4.2, 2.3, 2.7).
describe('MessageInput', () => {
  // Baut vor jedem Test die Eingabe neu und setzt die Attrappe zurück: Standard ist «angenommen».
  beforeEach(() => {
    vi.mocked(sendMessage).mockReset();
    vi.mocked(sendMessage).mockResolvedValue('accepted');
    render(<MessageInput roomId={ROOM_ID} senderId={SENDER_ID} senderName={SENDER_NAME} />);
  });

  // Der Platzhalter im leeren Feld.
  it('shows the placeholder in the empty field', () => {
    expect(screen.getByPlaceholderText('Schreib eine Nachricht …')).toBeInTheDocument();
  });

  // Bei leerem Text lässt sich nichts senden.
  it('disables the button for an empty text', () => {
    expect(findSendButton()).toBeDisabled();
  });

  // Nur Leerzeichen zählen nach dem Abschneiden als leer.
  it('disables the button for a text of only spaces', () => {
    typeText('     ');

    expect(findSendButton()).toBeDisabled();
  });

  // Mehr als 2000 Zeichen sind zu viel.
  it('disables the button for more than 2000 characters', () => {
    typeText('a'.repeat(2001));

    expect(findSendButton()).toBeDisabled();
  });

  // Genau 2000 Zeichen sind erlaubt.
  it('enables the button for exactly 2000 characters', () => {
    typeText('a'.repeat(2000));

    expect(findSendButton()).toBeEnabled();
  });

  // Die Eingabetaste sendet bei leerem Text nichts.
  it('does not send with the enter key for an empty text', () => {
    pressEnter();

    expect(sendMessage).not.toHaveBeenCalled();
  });

  // Die Eingabetaste sendet bei Text nur aus Leerzeichen nichts.
  it('does not send with the enter key for a text of only spaces', () => {
    typeText('     ');

    pressEnter();

    expect(sendMessage).not.toHaveBeenCalled();
  });

  // Die Eingabetaste sendet bei mehr als 2000 Zeichen nichts.
  it('does not send with the enter key for more than 2000 characters', () => {
    typeText('a'.repeat(2001));

    pressEnter();

    expect(sendMessage).not.toHaveBeenCalled();
  });

  // Unter 1900 Zeichen gibt es keinen Zähler.
  it('shows no counter below 1900 characters', () => {
    typeText('a'.repeat(1899));

    expect(screen.queryByText(/ \/ 2000/)).not.toBeInTheDocument();
  });

  // Ab 1900 Zeichen steht der Zähler da.
  it('shows the counter from 1900 characters', () => {
    typeText('a'.repeat(1900));

    expect(screen.getByText('1900 / 2000')).toBeInTheDocument();
  });

  // Gezählt wird der Text ohne Leerzeichen am Anfang und am Ende.
  it('counts the text without spaces at the start and the end', () => {
    typeText('   ' + 'a'.repeat(1900) + '   ');

    expect(screen.getByText('1900 / 2000')).toBeInTheDocument();
  });

  // Bis 2000 ist der Zähler normal, darüber wird er rot (die Klasse dafür).
  it('turns the counter red above 2000 characters', () => {
    typeText('a'.repeat(2000));
    expect(screen.getByText('2000 / 2000')).not.toHaveClass('counter-over');

    typeText('a'.repeat(2001));
    expect(screen.getByText('2001 / 2000')).toHaveClass('counter-over');
  });

  // Gesendet wird der Text ohne Leerzeichen am Anfang und am Ende, mit Raum, senderId und Name.
  it('sends the trimmed text with room, senderId and name', async () => {
    typeText('   Hallo zusammen   ');

    await clickSendAndWait();

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith({
      roomId: ROOM_ID,
      senderId: SENDER_ID,
      senderName: SENDER_NAME,
      content: 'Hallo zusammen',
    });
  });

  // Während des Sendens ist der Knopf gesperrt, und ein zweites Absenden sendet nichts.
  it('locks the button while sending and sends only once', async () => {
    // Beginnt als leere Funktion und wird unten durch das Auflösen der Antwort ersetzt.
    let answerSend: (result: SendResult) => void = () => {};
    // Eine Antwort, die erst ankommt, wenn der Test answerSend aufruft.
    const pendingSend = new Promise<SendResult>((resolve) => {
      answerSend = resolve;
    });
    vi.mocked(sendMessage).mockReturnValue(pendingSend);
    typeText('Hallo');

    fireEvent.click(findSendButton());
    expect(findSendButton()).toBeDisabled();
    pressEnter();
    expect(sendMessage).toHaveBeenCalledTimes(1);

    answerSend('accepted');
    await act(waitForPromises);
  });

  // Bei 202 wird das Feld leer.
  it('empties the field after 202', async () => {
    typeText('Hallo');

    await clickSendAndWait();

    expect(screen.getByPlaceholderText('Schreib eine Nachricht …')).toHaveValue('');
  });

  // Bei 400 steht Meldung A über dem Feld, der Text bleibt, der Knopf ist wieder frei.
  it('shows notice A for a rejected message and keeps the text', async () => {
    vi.mocked(sendMessage).mockResolvedValue('rejected');
    typeText('Hallo');

    await clickSendAndWait();

    expect(screen.getByText(NOTICE_A)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Schreib eine Nachricht …')).toHaveValue('Hallo');
    expect(findSendButton()).toBeEnabled();
  });

  // Bei jedem anderen Fehler steht Meldung B da, der Text bleibt, der Knopf ist wieder frei.
  it('shows notice B for a failed message and keeps the text', async () => {
    vi.mocked(sendMessage).mockResolvedValue('failed');
    typeText('Hallo');

    await clickSendAndWait();

    expect(screen.getByText(NOTICE_B)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Schreib eine Nachricht …')).toHaveValue('Hallo');
    expect(findSendButton()).toBeEnabled();
  });

  // Meldung B bleibt stehen, auch wenn die Person weitertippt. Erst ein 202 räumt sie weg.
  it('keeps notice B while typing and removes it after the next 202', async () => {
    vi.mocked(sendMessage).mockResolvedValue('failed');
    typeText('Hallo');
    await clickSendAndWait();

    typeText('Hallo noch einmal');
    expect(screen.getByText(NOTICE_B)).toBeInTheDocument();

    vi.mocked(sendMessage).mockResolvedValue('accepted');
    await clickSendAndWait();

    expect(screen.queryByText(NOTICE_B)).not.toBeInTheDocument();
  });

  // Meldung A verschwindet ebenfalls beim nächsten 202.
  it('removes notice A after the next 202', async () => {
    vi.mocked(sendMessage).mockResolvedValue('rejected');
    typeText('Hallo');
    await clickSendAndWait();
    expect(screen.getByText(NOTICE_A)).toBeInTheDocument();

    vi.mocked(sendMessage).mockResolvedValue('accepted');
    await clickSendAndWait();

    expect(screen.queryByText(NOTICE_A)).not.toBeInTheDocument();
  });
});
