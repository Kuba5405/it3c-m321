import { useState } from 'react';
import { setLastRoomId } from '../session';
import RoomChat from './RoomChat';
import RoomList from './RoomList';

// Was ChatScreen von aussen braucht: den Raum, der beim Start offen ist, und den Namen aus der
// Anmeldung.
type ChatScreenProps = {
  roomId: string;
  senderName: string;
};

// Der Chat-Bildschirm (Spezifikation 4.2): links die Raumliste, rechts der Chatbereich des offenen
// Raums. Er weiss, welcher Raum offen ist, und wechselt ihn auf einen Klick, ohne die Seite neu zu
// laden (5.4). Der Chatbereich bekommt den Raum als key: React wirft ihn beim Wechsel weg und baut
// einen neuen. Dabei schliesst er den alten Stream, und der neue Raum beginnt mit leerem Speicher.
export default function ChatScreen({ roomId, senderName }: ChatScreenProps) {
  const [openRoomId, setOpenRoomId] = useState(roomId);

  // Wechselt den Raum und merkt ihn sich für das Neuladen. Ein Klick auf den schon offenen Raum
  // ändert nichts: Der key bleibt gleich, und React baut den Chatbereich nicht neu.
  function handleSelectRoom(newRoomId: string) {
    setLastRoomId(newRoomId);
    setOpenRoomId(newRoomId);
  }

  return (
    <div className="chat-layout" data-testid="chat-screen">
      <RoomList senderName={senderName} openRoomId={openRoomId} onSelectRoom={handleSelectRoom} />
      <RoomChat key={openRoomId} roomId={openRoomId} senderName={senderName} />
    </div>
  );
}
