import { describe, expect, it } from 'vitest';
import { rooms } from './rooms';

// Die Raumliste steht fest im Code (Spezifikation 2, Entscheidungen). Die Tests halten
// Anzahl, Reihenfolge und UUIDs fest, weil die Seite und die curl-Befehle der Abnahme sich darauf verlassen.
describe('rooms', () => {
  // Es sind genau 8 Räume, in der Reihenfolge aus der Spezifikation.
  it('has the 8 rooms in the agreed order', () => {
    const names = [];
    for (const room of rooms) {
      names.push(room.name);
    }

    expect(names).toEqual(['Allgemein', 'Gaming', 'Musik', 'Arbeit', 'Sport', 'Filme', 'Random', 'Coding']);
  });

  // Die UUIDs sind von Hand gewählt: ...0001 bis ...0008 in der Reihenfolge der Liste.
  it('numbers the room ids from 1 to 8', () => {
    for (let i = 0; i < rooms.length; i++) {
      const number = String(i + 1).padStart(12, '0');

      expect(rooms[i].id).toBe('00000000-0000-4000-8000-' + number);
    }
  });
});
