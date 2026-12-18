// Was Notice von aussen braucht: den Text der Meldung.
type NoticeProps = {
  text: string;
};

// Eine Meldung der Seite (Spezifikation 2.7): ein kurzer Text an einer festen Stelle, zum
// Beispiel direkt über dem Eingabefeld. Notice weiss nicht, welche Meldung es ist, den Text und
// den Zeitpunkt bestimmt, wer sie anzeigt. role="alert" sorgt dafür, dass Vorlese-Programme sie
// ansagen.
export default function Notice({ text }: NoticeProps) {
  return (
    <p className="notice" role="alert">
      {text}
    </p>
  );
}
