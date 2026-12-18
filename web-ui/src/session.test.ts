import { beforeEach, describe, expect, it } from 'vitest';
import { rooms } from './rooms';
import {
  getLastRoomId,
  getOpenRoomId,
  getSenderId,
  getSenderName,
  setLastRoomId,
  setSenderName,
} from './session';

// Die Sitzungsdaten liegen im sessionStorage des Tabs (Spezifikation 2.6). Jeder Test beginnt mit einem leeren Speicher,
// so wie ein frisch geöffneter Tab.
describe('session', () => {
  // Leert den Speicher vor jedem Test, damit sich die Tests nicht beeinflussen.
  beforeEach(() => {
    sessionStorage.clear();
  });

  // Beim ersten Aufruf entsteht eine UUID und wird gespeichert.
  it('creates a senderId on the first call', () => {
    const senderId = getSenderId();

    expect(senderId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(sessionStorage.getItem('senderId')).toBe(senderId);
  });

  // Ein Neuladen des Tabs behält den sessionStorage, also muss auch die senderId bleiben (S3).
  it('returns the same senderId on every later call', () => {
    const first = getSenderId();
    const second = getSenderId();

    expect(second).toBe(first);
  });

  // Ein anderer Tab hat einen anderen sessionStorage und braucht darum eine andere senderId (S3).
  it('gives a fresh tab a different senderId', () => {
    const first = getSenderId();
    sessionStorage.clear();
    const second = getSenderId();

    expect(second).not.toBe(first);
  });

  // Vor der Anmeldung gibt es keinen Namen.
  it('has no senderName before the login', () => {
    expect(getSenderName()).toBe('');
  });

  // Der Name aus der Anmeldung lässt sich schreiben und wieder lesen.
  it('stores the senderName', () => {
    setSenderName('Anna');

    expect(getSenderName()).toBe('Anna');
  });

  // Vor dem ersten Raumwechsel gibt es keinen zuletzt offenen Raum.
  it('has no lastRoomId at the start', () => {
    expect(getLastRoomId()).toBe('');
  });

  // Der zuletzt offene Raum lässt sich schreiben und wieder lesen.
  it('stores the lastRoomId', () => {
    setLastRoomId(rooms[3].id);

    expect(getLastRoomId()).toBe(rooms[3].id);
  });

  // Gibt es noch keinen zuletzt offenen Raum, öffnet sich der erste der Liste.
  it('opens the first room when there is no lastRoomId', () => {
    expect(getOpenRoomId()).toBe(rooms[0].id);
  });

  // Gibt es einen zuletzt offenen Raum, öffnet sich dieser.
  it('opens the lastRoomId when there is one', () => {
    setLastRoomId(rooms[2].id);

    expect(getOpenRoomId()).toBe(rooms[2].id);
  });
});
