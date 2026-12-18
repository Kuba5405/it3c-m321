import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../messageStore';
import MessageList from './MessageList';

const OWN_SENDER_ID = 'own-sender-id';

// Baut eine Testnachricht mit der gegebenen id und dem gegebenen Text. sentAt ist bei allen gleich.
function makeMessage(id: string, content: string, sentAt: string): ChatMessage {
  return {
    id: id,
    roomId: '00000000-0000-4000-8000-000000000001',
    senderId: 'foreign-sender-id',
    senderName: 'Anna',
    content: content,
    sentAt: sentAt,
  };
}

// Gibt den Listen-Container zurück, in dem gescrollt wird.
function findList(container: HTMLElement): HTMLElement {
  const list = container.querySelector('.message-list');
  if (list === null) {
    throw new Error('message-list not found');
  }
  return list as HTMLElement;
}

// jsdom hat kein Layout: scrollTop, clientHeight und scrollHeight sind immer 0. Diese Funktion legt für
// ein Element feste Werte fest und gibt einen Griff zurück, über den der Test scrollTop lesen und setzen
// kann. So lässt sich prüfen, ob die Liste scrollt, ohne einen echten Browser zu brauchen.
function fakeLayout(list: HTMLElement, clientHeight: number, scrollHeight: number) {
  const state = { scrollTop: 0 };
  Object.defineProperty(list, 'clientHeight', { configurable: true, value: clientHeight });
  Object.defineProperty(list, 'scrollHeight', { configurable: true, value: scrollHeight });

  // Liest scrollTop aus dem Zustand des Tests.
  function readScrollTop(): number {
    return state.scrollTop;
  }

  // Schreibt scrollTop in den Zustand des Tests, so wie es der Browser beim Scrollen tut.
  function writeScrollTop(value: number) {
    state.scrollTop = value;
  }

  Object.defineProperty(list, 'scrollTop', { configurable: true, get: readScrollTop, set: writeScrollTop });
  return state;
}

// Die Nachrichtenliste (Spezifikation 4.2): die älteste oben, jede Nachricht als MessageBubble.
describe('MessageList', () => {
  const first = makeMessage('a', 'Erste', '2026-12-17T13:00:00.000Z');
  const second = makeMessage('b', 'Zweite', '2026-12-17T13:01:00.000Z');
  const third = makeMessage('c', 'Dritte', '2026-12-17T13:02:00.000Z');

  // Die Liste zeigt die Nachrichten in der Reihenfolge, in der sie übergeben werden.
  it('shows the messages in the order they are given', () => {
    const { container } = render(
      <MessageList messages={[first, second, third]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );

    const bubbles = container.querySelectorAll('.message-bubble');

    expect(bubbles).toHaveLength(3);
    expect(bubbles[0]).toHaveTextContent('Erste');
    expect(bubbles[1]).toHaveTextContent('Zweite');
    expect(bubbles[2]).toHaveTextContent('Dritte');
  });

  // Sortiert wird nie: Auch wenn sentAt andersherum läge, bleibt die übergebene Reihenfolge.
  it('never sorts by sentAt', () => {
    const newer = makeMessage('x', 'Neuer', '2026-12-17T14:00:00.000Z');
    const older = makeMessage('y', 'Aelter', '2026-12-17T09:00:00.000Z');

    const { container } = render(
      <MessageList messages={[newer, older]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );

    const bubbles = container.querySelectorAll('.message-bubble');

    expect(bubbles[0]).toHaveTextContent('Neuer');
    expect(bubbles[1]).toHaveTextContent('Aelter');
  });

  // Eine leere Liste zeigt keine Nachricht.
  it('shows nothing for an empty list', () => {
    const { container } = render(
      <MessageList messages={[]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );

    expect(container.querySelectorAll('.message')).toHaveLength(0);
    expect(screen.queryByText('Erste')).not.toBeInTheDocument();
  });

  // Ist die Liste unten und es kommt eine neue Nachricht, scrollt sie mit nach unten.
  it('scrolls down with a new message when the list is at the bottom', () => {
    const { container, rerender } = render(
      <MessageList messages={[first, second]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );
    const list = findList(container);
    const layout = fakeLayout(list, 400, 1000);
    layout.scrollTop = 600;
    fireEvent.scroll(list);

    rerender(
      <MessageList messages={[first, second, third]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );

    expect(layout.scrollTop).toBe(1000);
  });

  // Hat die Person nach oben gescrollt, bleibt die Liste bei einer neuen Nachricht stehen.
  it('stays where it is when the person has scrolled up', () => {
    const { container, rerender } = render(
      <MessageList messages={[first, second]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );
    const list = findList(container);
    const layout = fakeLayout(list, 400, 1000);
    layout.scrollTop = 100;
    fireEvent.scroll(list);

    rerender(
      <MessageList messages={[first, second, third]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );

    expect(layout.scrollTop).toBe(100);
  });

  // Nach dem Laden des Verlaufs springt die Liste ganz nach unten, auch wenn sie vorher oben stand.
  it('jumps to the bottom when jumpToBottomCount grows', () => {
    const { container, rerender } = render(
      <MessageList messages={[first, second]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={0} />,
    );
    const list = findList(container);
    const layout = fakeLayout(list, 400, 1000);
    layout.scrollTop = 100;
    fireEvent.scroll(list);

    rerender(
      <MessageList messages={[first, second]} ownSenderId={OWN_SENDER_ID} jumpToBottomCount={1} />,
    );

    expect(layout.scrollTop).toBe(1000);
  });
});
