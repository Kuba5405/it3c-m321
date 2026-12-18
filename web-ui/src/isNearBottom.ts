// So viele Pixel darf die Liste vom unteren Rand entfernt sein und gilt trotzdem noch als «unten»
// (Spezifikation 4.2).
const NEAR_BOTTOM_PIXELS = 50;

// Sagt, ob die Liste unten ist: höchstens 50 Pixel vom unteren Rand entfernt. Sie ist eine eigene
// reine Funktion, weil es in den Tests (jsdom) kein Layout gibt: Die Zahlen lassen sich hier
// einfach vorgeben. Der Abstand zum Rand ist die ganze Höhe, minus das, was oben schon weggescrollt
// ist, minus das, was im Fenster sichtbar ist.
export function isNearBottom(scrollTop: number, clientHeight: number, scrollHeight: number): boolean {
  const distanceToBottom = scrollHeight - scrollTop - clientHeight;
  return distanceToBottom <= NEAR_BOTTOM_PIXELS;
}
