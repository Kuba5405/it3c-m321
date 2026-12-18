import { describe, expect, it } from 'vitest';
import { formatTime } from './formatTime';

// Baut den Zeitpunkt aus Ortszeit-Teilen und gibt ihn als Text zurück, so wie ihn der Server schickt (UTC). Die
// Tests hängen so nicht von der Zeitzone des Rechners ab: Sie schreiben die Uhrzeit in der Ortszeit vor und
// erwarten sie in der Ortszeit zurück.
function sentAtLocal(year: number, month: number, day: number, hour: number, minute: number): string {
  const localDate = new Date(year, month - 1, day, hour, minute);
  return localDate.toISOString();
}

// Die Uhrzeit einer Nachricht (Spezifikation 4.2): in der Ortszeit des Browsers, 24 Stunden.
describe('formatTime', () => {
  const now = new Date(2026, 11, 17, 20, 0);

  // Eine Nachricht von heute zeigt nur die Uhrzeit.
  it('shows only the time for a message from today', () => {
    const text = formatTime(sentAtLocal(2026, 12, 17, 14, 52), now);

    expect(text).toBe('14:52');
  });

  // Eine Nachricht von einem früheren Tag zeigt zuerst Tag und Monat.
  it('shows day, month and time for a message from an earlier day', () => {
    const text = formatTime(sentAtLocal(2026, 12, 16, 14, 52), now);

    expect(text).toBe('16.12. 14:52');
  });

  // Einstellige Zahlen bekommen eine führende Null.
  it('pads hours, minutes, days and months with a leading zero', () => {
    const text = formatTime(sentAtLocal(2026, 1, 5, 9, 5), now);

    expect(text).toBe('05.01. 09:05');
  });

  // 24 Stunden, nicht 12 mit AM und PM.
  it('uses 24 hours', () => {
    const text = formatTime(sentAtLocal(2026, 12, 17, 21, 30), now);

    expect(text).toBe('21:30');
  });

  // Kurz nach Mitternacht ist es noch derselbe Tag wie heute.
  it('treats a message just after midnight today as today', () => {
    const text = formatTime(sentAtLocal(2026, 12, 17, 0, 1), now);

    expect(text).toBe('00:01');
  });

  // Kurz vor Mitternacht gestern ist ein früherer Tag.
  it('treats a message just before midnight yesterday as an earlier day', () => {
    const text = formatTime(sentAtLocal(2026, 12, 16, 23, 59), now);

    expect(text).toBe('16.12. 23:59');
  });

  // Nachkommastellen im Zeitstempel (Stream: neun, Verlauf: sechs) ändern die Anzeige nicht.
  it('ignores fractions of a second in sentAt', () => {
    const iso = sentAtLocal(2026, 12, 17, 14, 52).replace('.000Z', '.713518425Z');

    expect(formatTime(iso, now)).toBe('14:52');
  });
});
