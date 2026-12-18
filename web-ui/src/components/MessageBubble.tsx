import { formatTime } from '../formatTime';
import type { ChatMessage } from '../messageStore';

// Was MessageBubble von aussen braucht: die Nachricht und die eigene senderId, damit sie weiss,
// ob die Nachricht eigen oder fremd ist.
type MessageBubbleProps = {
  message: ChatMessage;
  ownSenderId: string;
};

// Eine einzelne Nachricht: Kopfzeile «senderName · Uhrzeit» und darunter die Sprechblase
// (Spezifikation 4.2). Eigene Nachrichten stehen rechts und blau, fremde links und grau, die
// Klassen dafür stehen in styles.css.
//
// Fremder Text ist immer Text (Spezifikation 5.6, S6): senderName und content stehen in
// geschweiften Klammern, und React setzt sie dann nie als HTML ein. Auch den Namen tippt ein
// anderer Benutzer ein. Text wird in dieser Datei nirgends als HTML eingesetzt.
export default function MessageBubble({ message, ownSenderId }: MessageBubbleProps) {
  const isOwn = message.senderId === ownSenderId;
  const className = isOwn ? 'message message-own' : 'message message-foreign';
  const header = message.senderName + ' · ' + formatTime(message.sentAt);

  return (
    <div className={className}>
      <div className="message-header">{header}</div>
      <p className="message-bubble">{message.content}</p>
    </div>
  );
}
