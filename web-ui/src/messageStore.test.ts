import { beforeEach, describe, expect, it } from 'vitest';
import { addMessage, createMessageStore, rebuildMessages } from './messageStore';
import type { ChatMessage, MessageStore } from './messageStore';

// Baut eine Testnachricht. Nur id, Text und Zeit sind wichtig, der Rest ist für alle gleich.
function makeMessage(id: string, content: string, sentAt: string): ChatMessage {
  return {
    id: id,
    roomId: '00000000-0000-4000-8000-000000000001',
    senderId: 'anna-id',
    senderName: 'Anna',
    content: content,
    sentAt: sentAt,
  };
}

// Gibt die ids der Liste in ihrer Reihenfolge zurück, damit die Tests sie leicht vergleichen können.
function idsOf(store: MessageStore): string[] {
  const ids: string[] = [];
  for (const message of store.messages) {
    ids.push(message.id);
  }
  return ids;
}

// Die Liste ohne Doppelte (Spezifikation 5.2): jede Nachricht geht durch addMessage, und nur die id entscheidet.
describe('messageStore', () => {
  let store: MessageStore;

  // Jeder Test beginnt mit einer leeren Liste.
  beforeEach(() => {
    store = createMessageStore();
  });

  // Eine Nachricht, deren id noch nicht da ist, kommt in die Liste, und addMessage meldet das mit true.
  it('reports true for a new message', () => {
    const isNew = addMessage(store, makeMessage('a', 'Erste', '2026-12-17T20:00:00.000001Z'));

    expect(isNew).toBe(true);
    expect(idsOf(store)).toEqual(['a']);
  });

  // Eine bekannte id kommt nicht noch einmal dazu, und addMessage meldet false.
  it('reports false for a known id and does not add it again', () => {
    addMessage(store, makeMessage('a', 'Erste', '2026-12-17T20:00:00.000001Z'));

    const isNew = addMessage(store, makeMessage('a', 'Erste', '2026-12-17T20:00:00.000001Z'));

    expect(isNew).toBe(false);
    expect(idsOf(store)).toEqual(['a']);
  });

  // Der Stream hat neun Nachkommastellen, der Verlauf sechs (Spezifikation 2.2). Es ist trotzdem dieselbe Nachricht.
  it('treats the same id with a different sentAt as the same message', () => {
    addMessage(store, makeMessage('a', 'Erste', '2026-12-17T20:00:00.123456789Z'));

    const isNew = addMessage(store, makeMessage('a', 'Erste', '2026-12-17T20:00:00.123457Z'));

    expect(isNew).toBe(false);
    expect(idsOf(store)).toEqual(['a']);
  });

  // Die Liste behält die Reihenfolge des Eintreffens und sortiert nie nach sentAt.
  it('keeps the order of arrival and never sorts by sentAt', () => {
    addMessage(store, makeMessage('late', 'Spät', '2026-12-17T20:00:09.000000Z'));
    addMessage(store, makeMessage('early', 'Früh', '2026-12-17T20:00:01.000000Z'));

    expect(idsOf(store)).toEqual(['late', 'early']);
  });

  // Nach dem Neuaufbau steht zuerst der Verlauf, danach «seit dem Verbinden».
  it('rebuilds with the history first and then the messages since connecting', () => {
    const history = [
      makeMessage('a', 'A', '2026-12-17T20:00:01.000000Z'),
      makeMessage('b', 'B', '2026-12-17T20:00:02.000000Z'),
    ];
    const sinceConnecting = [makeMessage('c', 'C', '2026-12-17T20:00:03.000000Z')];

    rebuildMessages(store, history, sinceConnecting);

    expect(idsOf(store)).toEqual(['a', 'b', 'c']);
  });

  // Eine Nachricht, die schon im Verlauf steht, kommt aus «seit dem Verbinden» nicht noch einmal dazu.
  it('does not add a message from since-connecting that is already in the history', () => {
    const history = [makeMessage('a', 'A', '2026-12-17T20:00:01.000000Z')];
    const sinceConnecting = [
      makeMessage('a', 'A', '2026-12-17T20:00:01.000000123Z'),
      makeMessage('b', 'B', '2026-12-17T20:00:02.000000Z'),
    ];

    rebuildMessages(store, history, sinceConnecting);

    expect(idsOf(store)).toEqual(['a', 'b']);
  });

  // Das Neuaufbauen ersetzt die alte Liste, es hängt nichts unten an (Spezifikation 5.5).
  it('replaces the old list when rebuilding', () => {
    addMessage(store, makeMessage('old', 'Alt', '2026-12-17T19:00:00.000000Z'));

    rebuildMessages(store, [makeMessage('a', 'A', '2026-12-17T20:00:01.000000Z')], []);

    expect(idsOf(store)).toEqual(['a']);
  });

  // Pflichttest S5: Nach einer Neuverbindung überschneiden sich die alte Liste, der Verlauf und die
  // Nachrichten «seit dem Verbinden». Danach steht jede id genau einmal da, erst der Verlauf, dann «seit dem Verbinden».
  it('shows no message twice after reconnecting', () => {
    addMessage(store, makeMessage('a', 'A', '2026-12-17T20:00:01.000000Z'));
    addMessage(store, makeMessage('b', 'B', '2026-12-17T20:00:02.000000Z'));
    const history = [
      makeMessage('b', 'B', '2026-12-17T20:00:02.000000Z'),
      makeMessage('c', 'C', '2026-12-17T20:00:03.000000Z'),
      makeMessage('d', 'D', '2026-12-17T20:00:04.000000Z'),
    ];
    const sinceConnecting = [
      makeMessage('c', 'C', '2026-12-17T20:00:03.000000123Z'),
      makeMessage('d', 'D', '2026-12-17T20:00:04.000000123Z'),
      makeMessage('e', 'E', '2026-12-17T20:00:05.000000123Z'),
    ];

    rebuildMessages(store, history, sinceConnecting);

    expect(idsOf(store)).toEqual(['b', 'c', 'd', 'e']);
    expect(store.knownIds.size).toBe(4);
  });
});
