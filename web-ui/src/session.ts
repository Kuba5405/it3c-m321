import { rooms } from './rooms';

// Die Schlüssel im sessionStorage (Spezifikation 2.6). Als Konstanten, damit sich
// niemand an einer Stelle vertippt.
const SENDER_ID_KEY = 'senderId';
const SENDER_NAME_KEY = 'senderName';
const LAST_ROOM_ID_KEY = 'lastRoomId';

// Gibt die senderId dieses Tabs zurück. Ohne Login kann der Server keine vergeben, darum
// erzeugt die Seite beim ersten Aufruf eine zufällige UUID und speichert sie. Ein Neuladen
// behält den sessionStorage und damit die senderId, ein neuer Tab bekommt eine neue (S3).
export function getSenderId(): string {
  const storedSenderId = sessionStorage.getItem(SENDER_ID_KEY);
  if (storedSenderId !== null) {
    return storedSenderId;
  }
  const newSenderId = crypto.randomUUID();
  sessionStorage.setItem(SENDER_ID_KEY, newSenderId);
  return newSenderId;
}

// Gibt den Namen aus der Anmeldung zurück, oder einen leeren Text, wenn sich der Tab
// noch nicht angemeldet hat.
export function getSenderName(): string {
  const storedName = sessionStorage.getItem(SENDER_NAME_KEY);
  if (storedName === null) {
    return '';
  }
  return storedName;
}

// Merkt sich den Namen beim Klick auf «Anmelden».
export function setSenderName(senderName: string): void {
  sessionStorage.setItem(SENDER_NAME_KEY, senderName);
}

// Gibt den zuletzt offenen Raum zurück, oder einen leeren Text, wenn es noch keinen gibt.
export function getLastRoomId(): string {
  const storedRoomId = sessionStorage.getItem(LAST_ROOM_ID_KEY);
  if (storedRoomId === null) {
    return '';
  }
  return storedRoomId;
}

// Merkt sich den Raum bei jedem Raumwechsel.
export function setLastRoomId(roomId: string): void {
  sessionStorage.setItem(LAST_ROOM_ID_KEY, roomId);
}

// Gibt den Raum zurück, der nach der Anmeldung offen ist: der zuletzt offene, und wenn es
// noch keinen gibt, der erste der Liste.
export function getOpenRoomId(): string {
  const lastRoomId = getLastRoomId();
  if (lastRoomId !== '') {
    return lastRoomId;
  }
  return rooms[0].id;
}
