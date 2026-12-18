import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { sendMessage } from '../api';
import type { SendResult } from '../api';
import Notice from './Notice';

// So viele Zeichen darf eine Nachricht höchstens haben, gezählt mit length (Spezifikation 2.3).
const MAX_LENGTH = 2000;

// Ab so vielen Zeichen zeigt die Seite den Zähler (Spezifikation 4.2).
const COUNTER_FROM = 1900;

// Meldung A (Spezifikation 2.7): Der Server hat mit 400 geantwortet.
const NOTICE_REJECTED = 'Der Server hat die Nachricht abgelehnt. Dein Text bleibt stehen, versuche es noch einmal.';

// Meldung B (Spezifikation 2.7): Der Chat-Dienst ist nicht erreichbar oder hat anders geantwortet.
const NOTICE_FAILED =
  'Der Chat-Dienst antwortet gerade nicht. Deine Nachricht wurde nicht gesendet. Versuche es in ein paar Sekunden noch einmal.';

// Was MessageInput von aussen braucht: den offenen Raum und wer schreibt. Beides setzt die Seite
// beim Senden selbst (Spezifikation 2.3).
type MessageInputProps = {
  roomId: string;
  senderId: string;
  senderName: string;
};

// Das Eingabefeld unten im Chat mit Senden-Knopf, Zähler und den Meldungen A und B (Spezifikation
// 4.2, 2.3, 2.7). Der Text bleibt im Feld, ausser der Server hat ihn mit 202 angenommen: Nur dann ist
// sicher, dass er angekommen ist. Während des Sendens ist der Knopf gesperrt, sonst könnte ein
// zweiter Klick dieselbe Nachricht zweimal senden.
export default function MessageInput({ roomId, senderId, senderName }: MessageInputProps) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [noticeText, setNoticeText] = useState('');

  const trimmedText = text.trim();
  const length = trimmedText.length;
  const isTooLong = length > MAX_LENGTH;
  const canSend = length > 0 && !isTooLong && !isSending;
  const showCounter = length >= COUNTER_FROM;

  // Übernimmt jeden Tastendruck ins Feld. Meldungen bleiben dabei stehen.
  function handleTextChange(event: ChangeEvent<HTMLInputElement>) {
    setText(event.target.value);
  }

  // Zeigt die Meldung zum Ergebnis oder räumt sie weg. Bei 202 verschwinden A und B und das Feld
  // wird leer, sonst bleibt der Text stehen.
  function showResult(result: SendResult) {
    if (result === 'accepted') {
      setText('');
      setNoticeText('');
    } else if (result === 'rejected') {
      setNoticeText(NOTICE_REJECTED);
    } else {
      setNoticeText(NOTICE_FAILED);
    }
  }

  // Schickt die Nachricht ab, ob per Knopf oder per Eingabetaste. Die Prüfung steht hier und nicht
  // nur am Knopf, weil die Eingabetaste den gesperrten Knopf umgeht.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) {
      return;
    }
    setIsSending(true);
    const request = { roomId: roomId, senderId: senderId, senderName: senderName, content: trimmedText };
    const result = await sendMessage(request);
    setIsSending(false);
    showResult(result);
  }

  let notice = null;
  if (noticeText !== '') {
    notice = <Notice text={noticeText} />;
  }

  let counter = null;
  if (showCounter) {
    const counterClass = isTooLong ? 'counter counter-over' : 'counter';
    counter = <span className={counterClass}>{length + ' / ' + MAX_LENGTH}</span>;
  }

  return (
    <div className="message-input">
      {notice}
      <form aria-label="Nachricht senden" onSubmit={handleSubmit}>
        <input type="text" value={text} placeholder="Schreib eine Nachricht …" onChange={handleTextChange} />
        <button type="submit" disabled={!canSend}>
          {'->'}
        </button>
      </form>
      {counter}
    </div>
  );
}
