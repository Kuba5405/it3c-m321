import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchHistory, sendMessage } from './api';

const ROOM_ID = '00000000-0000-4000-8000-000000000001';

// Die Anfrage, die die Seite beim Senden schickt: nur die vier Felder, die sie selbst setzt (Spezifikation 2.3).
const sendRequest = {
  roomId: ROOM_ID,
  senderId: 'anna-id',
  senderName: 'Anna',
  content: 'Hallo zusammen',
};

// Baut eine nachgebaute Antwort. text und json sind Spione, damit die Tests sehen, ob die Seite den Body liest.
function fakeResponse(status: number, body: unknown) {
  return {
    status: status,
    ok: status >= 200 && status < 300,
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(''),
  };
}

// Die zwei Aufrufe der Seite an den Server, ohne echten Server: fetch wird durch einen Spion ersetzt.
describe('api', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  // Ersetzt fetch vor jedem Test durch einen frischen Spion.
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  // Stellt das echte fetch nach jedem Test wieder her.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Senden: POST an den relativen Pfad /api/messages, als JSON.
  it('sends a POST to /api/messages with a JSON content type', async () => {
    fetchMock.mockResolvedValue(fakeResponse(202, { id: 'x', sentAt: 'y' }));

    await sendMessage(sendRequest);

    const call = fetchMock.mock.calls[0];
    expect(call[0]).toBe('/api/messages');
    expect(call[1].method).toBe('POST');
    expect(call[1].headers['Content-Type']).toBe('application/json');
  });

  // Der Body hat genau vier Felder: kein id und kein sentAt, die vergibt der Server.
  it('sends exactly the four fields roomId, senderId, senderName and content', async () => {
    fetchMock.mockResolvedValue(fakeResponse(202, { id: 'x', sentAt: 'y' }));

    await sendMessage(sendRequest);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(Object.keys(body).sort()).toEqual(['content', 'roomId', 'senderId', 'senderName']);
    expect(body.content).toBe('Hallo zusammen');
  });

  // 202 heisst angenommen.
  it('reports accepted for status 202', async () => {
    fetchMock.mockResolvedValue(fakeResponse(202, { id: 'x', sentAt: 'y' }));

    const result = await sendMessage(sendRequest);

    expect(result).toBe('accepted');
  });

  // 400 heisst abgelehnt (Meldung A).
  it('reports rejected for status 400', async () => {
    fetchMock.mockResolvedValue(fakeResponse(400, {}));

    const result = await sendMessage(sendRequest);

    expect(result).toBe('rejected');
  });

  // Jeder andere Status ist ein Ausfall (Meldung B), auch 500, 502, 503 und 504 (S7).
  it('reports failed for every other status', async () => {
    const otherStatuses = [200, 404, 500, 502, 503, 504];

    for (const status of otherStatuses) {
      fetchMock.mockResolvedValue(fakeResponse(status, {}));

      const result = await sendMessage(sendRequest);

      expect(result).toBe('failed');
    }
  });

  // Keine Antwort (Netz weg, Gateway nicht erreichbar): fetch wirft, die Seite meldet Ausfall.
  it('reports failed when there is no response at all', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const result = await sendMessage(sendRequest);

    expect(result).toBe('failed');
  });

  // Bei einem Fehler entscheidet nur der Statuscode, der Body wird nicht gelesen (Spezifikation 2.3).
  it('does not read the body of an error response', async () => {
    const response = fakeResponse(503, {});
    fetchMock.mockResolvedValue(response);

    await sendMessage(sendRequest);

    expect(response.json).not.toHaveBeenCalled();
    expect(response.text).not.toHaveBeenCalled();
  });

  // Verlauf: GET an den relativen Pfad, immer mit limit=50 (Spezifikation 2.5).
  it('asks for the history of the room with limit 50', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, []));

    await fetchHistory(ROOM_ID);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/messages?roomId=' + ROOM_ID + '&limit=50');
  });

  // Bei 200 kommt das Array der Nachrichten zurück, in der Reihenfolge des Servers.
  it('returns the array of messages for status 200', async () => {
    const messages = [
      { id: 'a', roomId: ROOM_ID, senderId: 's', senderName: 'Anna', content: 'Erste', sentAt: '2026-12-17T20:00:01Z' },
      { id: 'b', roomId: ROOM_ID, senderId: 's', senderName: 'Anna', content: 'Zweite', sentAt: '2026-12-17T20:00:02Z' },
    ];
    fetchMock.mockResolvedValue(fakeResponse(200, messages));

    const result = await fetchHistory(ROOM_ID);

    expect(result).toEqual(messages);
  });

  // Ein leerer Raum gibt ein leeres Array und keinen Fehler.
  it('returns an empty array for an empty room', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, []));

    const result = await fetchHistory(ROOM_ID);

    expect(result).toEqual([]);
  });

  // Bei jedem anderen Status ist es ein Fehler (Meldung C).
  it('throws an error for every status other than 200', async () => {
    const otherStatuses = [400, 500, 502, 504];

    for (const status of otherStatuses) {
      fetchMock.mockResolvedValue(fakeResponse(status, {}));

      await expect(fetchHistory(ROOM_ID)).rejects.toThrow();
    }
  });

  // Auch ein Netzfehler ist ein Fehler für die Seite.
  it('throws an error when there is no response at all', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchHistory(ROOM_ID)).rejects.toThrow();
  });
});
