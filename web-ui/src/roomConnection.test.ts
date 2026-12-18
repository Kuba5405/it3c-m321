import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMessageStore } from './messageStore';
import type { ChatMessage, MessageStore } from './messageStore';
import { createRoomConnection } from './roomConnection';
import type { RoomConnection, RoomConnectionListener } from './roomConnection';

const ROOM_A = '00000000-0000-4000-8000-000000000001';
const ROOM_B = '00000000-0000-4000-8000-000000000002';

// Die Funktionen, die die Seite an den EventSource hängt, als Typen mit Namen.
type OpenHandler = () => void;
type MessageHandler = (event: { data: string }) => void;
type ErrorHandler = () => void;

// Ein nachgebauter EventSource. Er öffnet keine echte Verbindung. Die Tests lösen onopen,
// onmessage und onerror von Hand aus und sehen, ob die Seite close() aufgerufen hat.
class FakeEventSource {
  static instances: FakeEventSource[] = [];

  url: string;
  isClosed = false;
  onopen: OpenHandler | null = null;
  onmessage: MessageHandler | null = null;
  onerror: ErrorHandler | null = null;

  // Merkt sich die Adresse und trägt sich in die Liste aller erzeugten Streams ein.
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  // Die Seite schliesst den Stream. Danach darf nichts mehr von ihm ankommen.
  close() {
    this.isClosed = true;
  }

  // Tut so, als stünde die Verbindung (onopen).
  triggerOpen() {
    this.onopen?.();
  }

  // Tut so, als käme eine Nachricht als JSON-Text im Feld data an.
  triggerMessage(message: ChatMessage) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  // Tut so, als wäre die Verbindung weg (onerror).
  triggerError() {
    this.onerror?.();
  }
}

// Baut eine Testnachricht. Nur id und Text sind wichtig.
function makeMessage(id: string, content: string, roomId: string = ROOM_A): ChatMessage {
  return {
    id: id,
    roomId: roomId,
    senderId: 'anna-id',
    senderName: 'Anna',
    content: content,
    sentAt: '2026-12-17T20:00:00.000000Z',
  };
}

// Baut eine nachgebaute Antwort des Servers für fetch.
function fakeResponse(status: number, body: unknown) {
  return {
    status: status,
    ok: status >= 200 && status < 300,
    json: vi.fn().mockResolvedValue(body),
  };
}

// Gibt die ids der Liste in ihrer Reihenfolge zurück.
function idsOf(store: MessageStore): string[] {
  const ids: string[] = [];
  for (const message of store.messages) {
    ids.push(message.id);
  }
  return ids;
}

// Der Ablauf «Raum laden» (Spezifikation 5.2) mit nachgebautem EventSource und angehaltener Uhr.
describe('roomConnection', () => {
  let store: MessageStore;
  let listener: RoomConnectionListener;
  let connection: RoomConnection;
  let fetchMock: ReturnType<typeof vi.fn>;

  // Baut vor jedem Test alles neu: leere Liste, Spione, angehaltene Uhr, nachgebauter EventSource und fetch.
  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, []));
    vi.stubGlobal('fetch', fetchMock);
    store = createMessageStore();
    listener = {
      onMessagesChanged: vi.fn(),
      onConnected: vi.fn(),
      onConnectionLost: vi.fn(),
      onHistoryLoaded: vi.fn(),
      onHistoryFailed: vi.fn(),
      onNewStreamMessage: vi.fn(),
    };
    connection = createRoomConnection(store, listener);
  });

  // Räumt nach jedem Test auf: echte Uhr, echtes EventSource und fetch.
  afterEach(() => {
    connection.close();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // Der Stream des Raums wird geöffnet, mit der roomId in der Adresse.
  it('opens the stream of the room', () => {
    connection.openRoom(ROOM_A);

    expect(FakeEventSource.instances.length).toBe(1);
    expect(FakeEventSource.instances[0].url).toBe('/api/stream?roomId=' + ROOM_A);
  });

  // Beim Raumwechsel geht der alte Stream zu (sonst belegt er eine der 6 Verbindungen), und ein neuer geht auf.
  it('closes the previous stream when another room is opened', () => {
    connection.openRoom(ROOM_A);
    connection.openRoom(ROOM_B);

    expect(FakeEventSource.instances[0].isClosed).toBe(true);
    expect(FakeEventSource.instances[1].url).toBe('/api/stream?roomId=' + ROOM_B);
    expect(FakeEventSource.instances[1].isClosed).toBe(false);
  });

  // Beim Raumwechsel wird die Liste geleert (Spezifikation 5.4).
  it('clears the list when another room is opened', () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerMessage(makeMessage('a', 'Alt'));

    vi.mocked(listener.onMessagesChanged).mockClear();

    connection.openRoom(ROOM_B);

    expect(idsOf(store)).toEqual([]);
    expect(store.knownIds.size).toBe(0);
    expect(listener.onMessagesChanged).toHaveBeenCalledTimes(1);
  });

  // Der Verlauf kommt erst 1 Sekunde nach onopen, nicht früher (Spezifikation 5.2).
  it('fetches the history 1 second after onopen and not earlier', async () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();

    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/messages?roomId=' + ROOM_A + '&limit=50');
  });

  // Nachrichten, die schon vor dem Verlauf über den Stream kommen, werden sofort gemeldet und gespeichert.
  it('reports a live message at once, before the history is there', () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    vi.mocked(listener.onMessagesChanged).mockClear();

    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));

    expect(idsOf(store)).toEqual(['live']);
    expect(listener.onMessagesChanged).toHaveBeenCalledTimes(1);
  });

  // Eine neue Nachricht aus dem Stream wird dem Bildschirm einzeln gemeldet (für den blinkenden Tab).
  it('reports a new stream message with onNewStreamMessage', () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    const message = makeMessage('live', 'Live');

    FakeEventSource.instances[0].triggerMessage(message);

    expect(listener.onNewStreamMessage).toHaveBeenCalledTimes(1);
    expect(listener.onNewStreamMessage).toHaveBeenCalledWith(message);
  });

  // Eine Nachricht, deren id schon in der Liste steht, ist nicht neu und wird nicht gemeldet.
  it('does not report a stream message whose id is already known', () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();

    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));
    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));

    expect(listener.onNewStreamMessage).toHaveBeenCalledTimes(1);
  });

  // Der Verlauf und der Neuaufbau der Liste laufen nicht über onmessage und werden nie als neue
  // Stream-Nachricht gemeldet, auch nicht die, die vorher schon live gemeldet wurde.
  it('does not report history messages or the rebuilt list as new stream messages', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, [makeMessage('h1', 'Verlauf 1'), makeMessage('live', 'Live')]));
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));

    await vi.advanceTimersByTimeAsync(1000);

    expect(idsOf(store)).toEqual(['h1', 'live']);
    expect(listener.onNewStreamMessage).toHaveBeenCalledTimes(1);
  });

  // Nach dem Verlauf steht die Liste neu da: zuerst der Verlauf, dann «seit dem Verbinden», jede id einmal.
  it('rebuilds the list with the history first and then the live messages, each id once', async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(200, [makeMessage('h1', 'Verlauf 1'), makeMessage('h2', 'Verlauf 2'), makeMessage('both', 'Beide')]),
    );
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    FakeEventSource.instances[0].triggerMessage(makeMessage('both', 'Beide'));
    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));

    await vi.advanceTimersByTimeAsync(1000);

    expect(idsOf(store)).toEqual(['h1', 'h2', 'both', 'live']);
    expect(listener.onHistoryLoaded).toHaveBeenCalledTimes(1);
  });

  // Bei onerror geht der Stream zu, die Seite meldet «Verbindung weg», und vor Ablauf von 2 Sekunden kommt kein neuer.
  it('closes the stream on onerror and reports the lost connection', async () => {
    connection.openRoom(ROOM_A);

    FakeEventSource.instances[0].triggerError();
    await vi.advanceTimersByTimeAsync(1999);

    expect(FakeEventSource.instances[0].isClosed).toBe(true);
    expect(listener.onConnectionLost).toHaveBeenCalledTimes(1);
    expect(FakeEventSource.instances.length).toBe(1);
  });

  // Nach 2 Sekunden öffnet die Seite einen NEUEN EventSource, ohne Last-Event-ID (nur die Adresse mit roomId).
  it('opens a new stream 2 seconds after an error, without a Last-Event-ID', async () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerError();

    await vi.advanceTimersByTimeAsync(2000);

    expect(FakeEventSource.instances.length).toBe(2);
    expect(FakeEventSource.instances[1].url).toBe('/api/stream?roomId=' + ROOM_A);
    expect(FakeEventSource.instances[1].url).not.toContain('Last-Event-ID');
  });

  // Misslingt es, versucht die Seite es alle 2 Sekunden weiter.
  it('keeps trying every 2 seconds while the stream fails', async () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerError();
    await vi.advanceTimersByTimeAsync(2000);
    FakeEventSource.instances[1].triggerError();
    await vi.advanceTimersByTimeAsync(2000);
    FakeEventSource.instances[2].triggerError();
    await vi.advanceTimersByTimeAsync(2000);

    expect(FakeEventSource.instances.length).toBe(4);
  });

  // Steht der neue Stream, meldet die Seite «verbunden» und holt den Verlauf NEU (Spezifikation 5.5).
  it('reports connected and fetches the history again after a reconnect', async () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    FakeEventSource.instances[0].triggerError();
    await vi.advanceTimersByTimeAsync(2000);
    FakeEventSource.instances[1].triggerOpen();
    await vi.advanceTimersByTimeAsync(1000);

    expect(listener.onConnected).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // Wechselt die Person den Raum, während der Verlauf lädt, wird die späte Antwort des alten Raums verworfen.
  it('discards a history answer for a room that is no longer open', async () => {
    // Beginnt als leere Funktion und wird unten durch das echte Auflösen der Antwort ersetzt.
    let answerHistory: (response: unknown) => void = () => {};
    // Eine Antwort, die erst später kommt: Der Test löst sie von Hand aus.
    const pendingHistory = new Promise((resolve) => {
      answerHistory = resolve;
    });
    fetchMock.mockReturnValueOnce(pendingHistory);
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    await vi.advanceTimersByTimeAsync(1000);

    connection.openRoom(ROOM_B);
    answerHistory(fakeResponse(200, [makeMessage('a1', 'Aus Raum A')]));
    await vi.advanceTimersByTimeAsync(0);

    expect(idsOf(store)).toEqual([]);
    expect(listener.onHistoryLoaded).not.toHaveBeenCalled();
  });

  // Ein Fehler im Verlauf meldet «Verlauf fehlgeschlagen» und lässt den Stream offen: neue Nachrichten kommen weiter.
  it('reports a failed history and keeps the stream open', async () => {
    fetchMock.mockResolvedValue(fakeResponse(500, {}));
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();

    await vi.advanceTimersByTimeAsync(1000);
    FakeEventSource.instances[0].triggerMessage(makeMessage('live', 'Live'));

    expect(listener.onHistoryFailed).toHaveBeenCalledTimes(1);
    expect(listener.onHistoryLoaded).not.toHaveBeenCalled();
    expect(FakeEventSource.instances[0].isClosed).toBe(false);
    expect(idsOf(store)).toEqual(['live']);
  });

  // close() beendet alles: Der Stream geht zu, und es kommt kein Neuverbinden und kein Verlauf mehr.
  it('stops everything when closed', async () => {
    connection.openRoom(ROOM_A);
    FakeEventSource.instances[0].triggerOpen();
    FakeEventSource.instances[0].triggerError();

    connection.close();
    await vi.advanceTimersByTimeAsync(5000);

    expect(FakeEventSource.instances.length).toBe(1);
    expect(FakeEventSource.instances[0].isClosed).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
