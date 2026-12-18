import { describe, expect, it } from 'vitest';
import { isNearBottom } from './isNearBottom';

// Ob die Liste unten ist (Spezifikation 4.2): höchstens 50 Pixel vom unteren Rand entfernt. Die Tests
// rechnen mit einer Liste von 1000 Pixel Höhe in einem Fenster von 400 Pixel. Ganz unten ist scrollTop
// dann 600.
describe('isNearBottom', () => {
  const scrollHeight = 1000;
  const clientHeight = 400;

  // Ganz unten ist der Abstand 0.
  it('is true at the very bottom', () => {
    expect(isNearBottom(600, clientHeight, scrollHeight)).toBe(true);
  });

  // Genau 50 Pixel Abstand zählt noch als unten.
  it('is true at exactly 50 pixels from the bottom', () => {
    expect(isNearBottom(550, clientHeight, scrollHeight)).toBe(true);
  });

  // 51 Pixel Abstand ist schon zu weit weg.
  it('is false at 51 pixels from the bottom', () => {
    expect(isNearBottom(549, clientHeight, scrollHeight)).toBe(false);
  });

  // Ganz oben gescrollt ist klar nicht unten.
  it('is false at the top', () => {
    expect(isNearBottom(0, clientHeight, scrollHeight)).toBe(false);
  });

  // Passt alles ins Fenster, gibt es nichts zu scrollen: Die Liste ist unten.
  it('is true when everything fits into the window', () => {
    expect(isNearBottom(0, 400, 300)).toBe(true);
  });
});
