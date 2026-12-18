import { describe, expect, it } from 'vitest';
import { replaceSmileys } from './smileys';

// Die Smileys (Spezifikation 6.1): Drei Zeichenfolgen zeigt die Seite bei der Anzeige als Emoji. Ersetzt
// werden nur ganze Wörter, alles andere bleibt genau, wie es getippt wurde.
describe('replaceSmileys', () => {
  // :) wird zum lächelnden Gesicht.
  it('replaces :) with a smiling face', () => {
    expect(replaceSmileys('Hallo :)')).toBe('Hallo 🙂');
  });

  // :D wird zum grinsenden Gesicht.
  it('replaces :D with a grinning face', () => {
    expect(replaceSmileys(':D')).toBe('😀');
  });

  // (y) wird zum Daumen hoch.
  it('replaces (y) with a thumbs up', () => {
    expect(replaceSmileys('(y)')).toBe('👍');
  });

  // Mehrere Smileys in einem Text werden alle ersetzt.
  it('replaces several smileys in one text', () => {
    expect(replaceSmileys('Hallo :) :D (y)')).toBe('Hallo 🙂 😀 👍');
  });

  // Derselbe Smiley mehrmals wird jedes Mal ersetzt.
  it('replaces the same smiley more than once', () => {
    expect(replaceSmileys(':) :)')).toBe('🙂 🙂');
  });

  // Ein Smiley mitten in einem Wort ist kein Smiley: «Pfad:D» bleibt.
  it('leaves :D inside a word unchanged', () => {
    expect(replaceSmileys('Pfad:D')).toBe('Pfad:D');
  });

  // Ein Smiley zwischen Buchstaben bleibt.
  it('leaves :) between letters unchanged', () => {
    expect(replaceSmileys('a:)b')).toBe('a:)b');
  });

  // Ein Smiley mit einem Zeichen direkt dahinter ist kein ganzes Wort und bleibt.
  it('leaves :) with a character right behind it unchanged', () => {
    expect(replaceSmileys('Super :)!')).toBe('Super :)!');
  });

  // Die Abstände bleiben genau erhalten, auch mehrere Leerzeichen hintereinander.
  it('keeps the spaces exactly as they were', () => {
    expect(replaceSmileys('  Hallo   :)  ')).toBe('  Hallo   🙂  ');
  });

  // Gross- und Kleinschreibung zählt: :d ist kein Smiley.
  it('does not replace :d in lower case', () => {
    expect(replaceSmileys(':d')).toBe(':d');
  });

  // Ein Text ohne Smiley bleibt gleich, auch der leere.
  it('leaves a text without smileys unchanged', () => {
    expect(replaceSmileys('Hallo zusammen')).toBe('Hallo zusammen');
    expect(replaceSmileys('')).toBe('');
  });

  // Wörter, die so heissen wie eingebaute Namen von JavaScript, sind keine Smileys und bleiben. Ein
  // Nachschlagen in einem normalen Objekt würde sie sonst als «gefunden» melden.
  it('leaves words like constructor and toString unchanged', () => {
    expect(replaceSmileys('constructor toString valueOf')).toBe('constructor toString valueOf');
  });
});
