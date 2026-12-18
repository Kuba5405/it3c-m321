import type { MouseEvent } from 'react';
import { rooms } from '../rooms';

// Was RoomList von aussen braucht: den eigenen Namen, den offenen Raum und eine Funktion, die die
// UUID des angeklickten Raums bekommt.
type RoomListProps = {
  senderName: string;
  openRoomId: string;
  onSelectRoom: (roomId: string) => void;
};

// Die Seitenleiste links (Spezifikation 4.2): oben der Name der App und der eigene Name, darunter
// die 8 Räume aus der festen Liste in deren Reihenfolge. Der offene Raum ist hervorgehoben. Ein Klick
// auf einen Raum meldet nur dessen UUID, was dann passiert, entscheidet ChatScreen.
export default function RoomList({ senderName, openRoomId, onSelectRoom }: RoomListProps) {
  // Meldet die UUID des angeklickten Raums. Die UUID steht am Knopf (data-room-id), so braucht
  // es nur eine Funktion für alle 8 Knöpfe.
  function handleRoomClick(event: MouseEvent<HTMLButtonElement>) {
    const roomId = event.currentTarget.dataset.roomId;
    if (roomId === undefined) {
      return;
    }
    onSelectRoom(roomId);
  }

  const roomButtons = [];
  for (const room of rooms) {
    const isOpen = room.id === openRoomId;
    const className = isOpen ? 'room-button room-open' : 'room-button';
    const ariaCurrent = isOpen ? 'true' : undefined;
    const button = (
      <button key={room.id} className={className} aria-current={ariaCurrent} data-room-id={room.id} onClick={handleRoomClick}>
        {room.name}
      </button>
    );
    roomButtons.push(button);
  }

  return (
    <aside className="sidebar">
      <h1>Gadu Chat</h1>
      <p className="own-name">{senderName}</p>
      <nav className="room-list">{roomButtons}</nav>
    </aside>
  );
}
