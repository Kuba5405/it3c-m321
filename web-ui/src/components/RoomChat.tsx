import { useEffect, useReducer, useRef, useState } from 'react';
import { createMessageStore } from '../messageStore';
import { createRoomConnection } from '../roomConnection';
import { rooms } from '../rooms';
import { getSenderId } from '../session';
import { createUnreadTitle } from '../unreadTitle';
import MessageInput from './MessageInput';
import MessageList from './MessageList';
import Notice from './Notice';

// Meldung C (Spezifikation 2.7): Der Verlauf gab einen Fehler. Oben im Chatbereich.
const NOTICE_HISTORY_FAILED = 'Der Verlauf konnte nicht geladen werden. Neue Nachrichten erscheinen trotzdem.';

// Meldung D (Spezifikation 2.7): Der Stream meldet einen Fehler. Oben im Chatbereich.
const NOTICE_CONNECTION_LOST = 'Verbindung weg, verbinde neu …';

// Meldung E (Spezifikation 2.7): Der Verlauf ist noch nicht da. In der Nachrichtenliste.
const NOTICE_HISTORY_LOADING = 'Verlauf wird geladen …';

// Meldung F (Spezifikation 2.7): Der Raum ist leer. In der Nachrichtenliste.
const NOTICE_EMPTY_ROOM = 'Noch keine Nachrichten in diesem Raum. Schreib die erste!';

// Wie es um den Verlauf steht: noch am Laden, da, oder fehlgeschlagen (Spezifikation 4.3).
type HistoryState = 'loading' | 'loaded' | 'failed';

// Was RoomChat von aussen braucht: den offenen Raum und den Namen aus der Anmeldung.
type RoomChatProps = {
  roomId: string;
  senderName: string;
};

// Zählt eins hoch. Damit lässt sich React zum Neuzeichnen bringen (rerender) und der Liste sagen,
// dass sie nach unten springen soll (jumpToBottom): Beide brauchen nur eine Zahl, die grösser wird.
function increase(count: number): number {
  return count + 1;
}

// Sucht den Namen eines Raums in der festen Liste. Gibt einen leeren Text zurück, wenn es die
// Raum-ID nicht gibt.
function findRoomName(roomId: string): string {
  for (const room of rooms) {
    if (room.id === roomId) {
      return room.name;
    }
  }
  return '';
}

// Der Chatbereich für genau einen Raum (Spezifikation 4.2, 4.3): setzt Kopf, Nachrichtenliste,
// Eingabe und die Meldungen C bis F zusammen. Er hält die Verbindung (roomConnection.ts) und den
// Speicher der Nachrichten (messageStore.ts), macht aber selbst keine Netzaufrufe. Die Verbindung
// meldet ihm über sechs Funktionen, was passiert, und er macht daraus Meldungen. Der Speicher wird
// nur von messageStore.ts verändert. Er zeichnet sich bei jeder Änderung neu.
//
// Beim Raumwechsel wird er nicht umgebaut, sondern weggeworfen und neu erzeugt (ChatScreen gibt ihm
// den Raum als key). Dadurch beginnt jeder Raum mit leerem Speicher, Meldung E und ohne die Meldungen
// des alten Raums, und der alte Stream wird geschlossen. Es gibt nichts zurückzusetzen, das man
// vergessen könnte (Spezifikation 5.4).
export default function RoomChat({ roomId, senderName }: RoomChatProps) {
  const [store] = useState(createMessageStore);
  const [, rerender] = useReducer(increase, 0);
  const [jumpToBottomCount, jumpToBottom] = useReducer(increase, 0);
  const [historyState, setHistoryState] = useState<HistoryState>('loading');
  const [isConnectionLost, setIsConnectionLost] = useState(false);
  const hasJumped = useRef(false);
  const senderId = getSenderId();
  const roomName = findRoomName(roomId);

  // Der Verlauf ist da: Meldung E und C verschwinden. Beim ersten Mal springt die Liste ganz nach
  // unten. Bei einer Neuverbindung später nicht: Wer gerade weiter oben liest, soll dort bleiben.
  function handleHistoryLoaded() {
    setHistoryState('loaded');
    if (!hasJumped.current) {
      hasJumped.current = true;
      jumpToBottom();
    }
  }

  // Der Verlauf ist fehlgeschlagen: Meldung C erscheint, Meldung E verschwindet.
  function handleHistoryFailed() {
    setHistoryState('failed');
  }

  // Der Stream steht: Meldung D verschwindet.
  function handleConnected() {
    setIsConnectionLost(false);
  }

  // Der Stream ist weg: Meldung D erscheint.
  function handleConnectionLost() {
    setIsConnectionLost(true);
  }

  // Öffnet beim Start den Raum und gibt eine Funktion zurück, die beim Verlassen die Verbindung
  // schliesst. React ruft sie auf, wenn der Bildschirm verschwindet oder der Raum wechselt.
  function connect() {
    const unreadTitle = createUnreadTitle(senderId);
    const listener = {
      onMessagesChanged: rerender,
      onConnected: handleConnected,
      onConnectionLost: handleConnectionLost,
      onHistoryLoaded: handleHistoryLoaded,
      onHistoryFailed: handleHistoryFailed,
      onNewStreamMessage: unreadTitle.onStreamMessage,
    };
    const connection = createRoomConnection(store, listener);
    connection.openRoom(roomId);
    // Räumt auf, wenn der Bildschirm verschwindet: schliesst Stream und Zeitgeber und stellt den
    // Titel des Tabs zurück.
    return function disconnect() {
      connection.close();
      unreadTitle.stop();
    };
  }

  useEffect(connect, [roomId, store, senderId]);

  let historyFailedNotice = null;
  if (historyState === 'failed') {
    historyFailedNotice = <Notice text={NOTICE_HISTORY_FAILED} />;
  }

  let connectionLostNotice = null;
  if (isConnectionLost) {
    connectionLostNotice = <Notice text={NOTICE_CONNECTION_LOST} />;
  }

  // E und F stehen in der Nachrichtenliste. F nur, wenn der Verlauf da und leer ist und noch keine
  // Nachricht über den Stream kam.
  let listHint = null;
  if (historyState === 'loading') {
    listHint = <p className="list-hint">{NOTICE_HISTORY_LOADING}</p>;
  } else if (historyState === 'loaded' && store.messages.length === 0) {
    listHint = <p className="list-hint">{NOTICE_EMPTY_ROOM}</p>;
  }

  return (
    <section className="chat-area">
      <header className="chat-header">{'# ' + roomName}</header>
      {historyFailedNotice}
      {connectionLostNotice}
      <div className="message-area">
        {listHint}
        <MessageList messages={store.messages} ownSenderId={senderId} jumpToBottomCount={jumpToBottomCount} />
      </div>
      <MessageInput roomId={roomId} senderId={senderId} senderName={senderName} />
    </section>
  );
}
