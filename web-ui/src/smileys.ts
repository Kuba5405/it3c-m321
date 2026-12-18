// Die Smileys, die die Seite ersetzt (Spezifikation 6.1): links getippt, rechts angezeigt. Nur
// diese drei, und nur genau so geschrieben: :d in Kleinbuchstaben ist kein Smiley.
//
// Es ist eine Map und kein normales Objekt: Ein Objekt kennt auch geerbte Namen wie «constructor»
// oder «toString», und ein Wort mit diesem Namen würde als «gefunden» ersetzt. Eine Map kennt nur
// ihre eigenen Einträge.
const SMILEYS = new Map<string, string>([
  [':)', '🙂'],
  [':D', '😀'],
  ['(y)', '👍'],
]);

// Ersetzt Smileys im Text einer Nachricht durch Emojis, nur für die Anzeige. Gespeichert wird der
// Text so, wie er getippt wurde. Der Text wird an den Leerzeichen in Wörter geteilt, und nur ein Wort,
// das genau ein Smiley ist, wird ersetzt. So bleiben «Pfad:D», «a:)b» und «Super :)!» unverändert.
// Danach werden die Wörter mit Leerzeichen wieder zusammengefügt, die Abstände bleiben also genau
// erhalten. Das Ergebnis ist weiter reiner Text: Ein Emoji ist ein normales Zeichen, es entsteht kein
// HTML (Spezifikation 5.6).
export function replaceSmileys(text: string): string {
  const words = text.split(' ');
  const replacedWords: string[] = [];
  for (const word of words) {
    const emoji = SMILEYS.get(word);
    if (emoji === undefined) {
      replacedWords.push(word);
    } else {
      replacedWords.push(emoji);
    }
  }
  return replacedWords.join(' ');
}
