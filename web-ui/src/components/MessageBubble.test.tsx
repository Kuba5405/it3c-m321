import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../messageStore';
import MessageBubble from './MessageBubble';

const OWN_SENDER_ID = 'own-sender-id';

// Baut eine Testnachricht von heute 14:52 (Ortszeit). Alles Wichtige lässt sich überschreiben.
function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  const base: ChatMessage = {
    id: 'a',
    roomId: '00000000-0000-4000-8000-000000000001',
    senderId: 'foreign-sender-id',
    senderName: 'Anna',
    content: 'Hallo zusammen',
    sentAt: new Date(2026, 11, 17, 14, 52).toISOString(),
  };
  return { ...base, ...overrides };
}

// Eine einzelne Nachricht mit Kopfzeile und Sprechblase (Spezifikation 4.2 und 5.6).
describe('MessageBubble', () => {
  // Hält die Uhr an, damit «heute» in den Tests immer der 17.12.2026 ist.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 17, 20, 0));
  });

  // Stellt die echte Uhr nach jedem Test wieder her.
  afterEach(() => {
    vi.useRealTimers();
  });

  // Pflichttest S6: Fremder Text ist immer Text. Weder Inhalt noch Name dürfen als HTML in die Seite kommen.
  it('shows foreign text as plain text', () => {
    const attack = '<img src=x onerror=alert(1)>';
    const message = makeMessage({ content: attack, senderName: attack });

    const { container } = render(<MessageBubble message={message} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(attack)).toBeInTheDocument();
    expect(container.querySelector('.message-header')).toHaveTextContent(attack + ' · 14:52');
  });

  // Die Kopfzeile zeigt senderName und Uhrzeit, getrennt durch einen Punkt.
  it('shows the sender name and the time in the header', () => {
    const { container } = render(<MessageBubble message={makeMessage()} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message-header')).toHaveTextContent('Anna · 14:52');
  });

  // Eine Nachricht von einem früheren Tag zeigt in der Kopfzeile auch das Datum.
  it('shows the date for a message from an earlier day', () => {
    const message = makeMessage({ sentAt: new Date(2026, 11, 16, 14, 52).toISOString() });

    const { container } = render(<MessageBubble message={message} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message-header')).toHaveTextContent('Anna · 16.12. 14:52');
  });

  // Der Text steht in der Sprechblase.
  it('shows the content in the bubble', () => {
    const { container } = render(<MessageBubble message={makeMessage()} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message-bubble')).toHaveTextContent('Hallo zusammen');
  });

  // Eine Nachricht mit der eigenen senderId steht rechts und blau: die Klasse «eigen».
  it('marks a message with the own senderId as own', () => {
    const message = makeMessage({ senderId: OWN_SENDER_ID });

    const { container } = render(<MessageBubble message={message} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message')).toHaveClass('message-own');
    expect(container.querySelector('.message')).not.toHaveClass('message-foreign');
  });

  // Jede andere Nachricht steht links und grau: die Klasse «fremd».
  it('marks every other message as foreign', () => {
    const { container } = render(<MessageBubble message={makeMessage()} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message')).toHaveClass('message-foreign');
    expect(container.querySelector('.message')).not.toHaveClass('message-own');
  });

  // Smileys im Text der Nachricht zeigt die Blase als Emoji (Spezifikation 6.1).
  it('shows smileys in the content as emojis', () => {
    const message = makeMessage({ content: 'Hallo :) :D (y)' });

    const { container } = render(<MessageBubble message={message} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message-bubble')).toHaveTextContent('Hallo 🙂 😀 👍');
  });

  // Der Name wird nicht ersetzt: Nur der Text der Nachricht ist dafür da.
  it('does not replace smileys in the sender name', () => {
    const message = makeMessage({ senderName: ':)', content: 'Hallo' });

    const { container } = render(<MessageBubble message={message} ownSenderId={OWN_SENDER_ID} />);

    expect(container.querySelector('.message-header')).toHaveTextContent(':) · 14:52');
  });
});
