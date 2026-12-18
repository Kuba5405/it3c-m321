import { fetchHistory } from './api';
import { addMessage, rebuildMessages } from './messageStore';
import type { ChatMessage, MessageStore } from './messageStore';

// Wie lange die Seite nach onopen wartet, bevor sie den Verlauf holt (Spezifikation 5.2).
// Eine Nachricht kurz vor onopen steht erst nach dem batch-writer in der Datenbank, und der
// chat-service meldet onopen, bevor er den Stream für den Raum anmeldet.
const HISTORY_DELAY_MS = 1000;

// Wie lange die Seite nach einem Fehler wartet, bevor sie einen neuen Stream öffnet (2.4).
const RECONNECT_DELAY_MS = 2000;

// Was die Verbindung dem Bildschirm meldet. Die Verbindung selbst kennt kein React: Sie
// ruft nur diese sechs Funktionen auf, und der Bildschirm macht daraus Meldungen D, C und E und den
// blinkenden Tab.
export type RoomConnectionListener = {
  // Die Nachrichtenliste hat sich geändert (neue Nachricht aus dem Stream, Liste neu aufgebaut oder geleert).
  onMessagesChanged: () => void;
  // Der Stream steht (onopen). Meldung D verschwindet.
  onConnected: () => void;
  // Der Stream ist weg (onerror). Meldung D erscheint.
  onConnectionLost: () => void;
  // Der Verlauf ist da und die Liste neu aufgebaut. Meldung E verschwindet.
  onHistoryLoaded: () => void;
  // Der Verlauf ist fehlgeschlagen. Meldung C erscheint, der Stream bleibt offen.
  onHistoryFailed: () => void;
  // Eine neue Nachricht ist über den Stream gekommen (nicht aus dem Verlauf, und ihre id war noch nicht
  // bekannt). Für den blinkenden Tab, der nur diese zählt (Spezifikation 6.2).
  onNewStreamMessage: (message: ChatMessage) => void;
};

// Die zwei Dinge, die der Bildschirm mit der Verbindung tut: einen Raum öffnen und aufhören.
export type RoomConnection = {
  // Öffnet einen Raum. Ein vorher offener Raum wird dabei geschlossen und geleert.
  openRoom: (roomId: string) => void;
  // Schliesst den Stream und stoppt Neuverbinden und Verlauf.
  close: () => void;
};

// Baut die Verbindung zu den Räumen: den Ablauf «Raum laden» (Spezifikation 5.2), das
// Neuverbinden (5.5) und das Verwerfen später Antworten (5.2). Sie benutzt messageStore.ts
// für die Liste und api.ts für den Verlauf.
export function createRoomConnection(store: MessageStore, listener: RoomConnectionListener): RoomConnection {
  let currentRoomId = '';
  let eventSource: EventSource | null = null;
  let historyTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  // Die Nachrichten, die seit dem Öffnen des Streams live gekommen sind («seit dem Verbinden»).
  let sinceConnecting: ChatMessage[] = [];
  // Zählt jeden Neuanfang. Eine späte Antwort oder ein später Zeitgeber merkt daran, dass die
  // Verbindung inzwischen eine andere ist, und tut nichts mehr.
  let generation = 0;

  // Schliesst den Stream und hält beide Zeitgeber an. Jede noch laufende Antwort wird damit veraltet.
  function stopStream(): void {
    generation = generation + 1;
    if (eventSource !== null) {
      eventSource.close();
      eventSource = null;
    }
    if (historyTimer !== null) {
      clearTimeout(historyTimer);
      historyTimer = null;
    }
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  // Holt den Verlauf und baut die Liste neu auf: zuerst der Verlauf, dann «seit dem Verbinden».
  // Gehört die Antwort nicht mehr zur aktuellen Verbindung (anderer Raum, neuer Stream), wird
  // sie verworfen. Ein Fehler meldet «Verlauf fehlgeschlagen» und lässt den Stream offen.
  async function loadHistory(roomId: string, myGeneration: number): Promise<void> {
    let history: ChatMessage[];
    try {
      history = await fetchHistory(roomId);
    } catch (error) {
      if (myGeneration === generation) {
        listener.onHistoryFailed();
      }
      return;
    }
    if (myGeneration !== generation) {
      return;
    }
    rebuildMessages(store, history, sinceConnecting);
    listener.onMessagesChanged();
    listener.onHistoryLoaded();
  }

  // Öffnet den Stream des aktuellen Raums, ohne Last-Event-ID: Ein neuer EventSource schickt den
  // Header nicht (Spezifikation 2.4). Wird beim Öffnen eines Raums und nach jedem Fehler benutzt.
  function connect(): void {
    stopStream();
    sinceConnecting = [];
    const myGeneration = generation;
    const roomId = currentRoomId;
    const newEventSource = new EventSource('/api/stream?roomId=' + roomId);
    eventSource = newEventSource;

    // Der Stream steht: «verbunden» melden und nach einer Sekunde den Verlauf holen.
    newEventSource.onopen = () => {
      if (myGeneration !== generation) {
        return;
      }
      listener.onConnected();
      // Der Verlauf kommt immer erst nach der Wartezeit, auch nach einem Neuverbinden.
      historyTimer = setTimeout(() => {
        loadHistory(roomId, myGeneration);
      }, HISTORY_DELAY_MS);
    };

    // Eine Nachricht aus dem Stream: sofort anzeigen und für «seit dem Verbinden» merken.
    newEventSource.onmessage = (event) => {
      if (myGeneration !== generation) {
        return;
      }
      const message: ChatMessage = JSON.parse(event.data);
      sinceConnecting.push(message);
      const isNew = addMessage(store, message);
      if (isNew) {
        listener.onMessagesChanged();
        listener.onNewStreamMessage(message);
      }
    };

    // Jeder Fehler wird gleich behandelt: Stream schliessen, «Verbindung weg» melden, nach
    // 2 Sekunden einen neuen öffnen. EventSource würde sonst selbst neu verbinden und dabei
    // Last-Event-ID schicken.
    newEventSource.onerror = () => {
      if (myGeneration !== generation) {
        return;
      }
      stopStream();
      listener.onConnectionLost();
      reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS);
    };
  }

  // Öffnet einen Raum: alte Verbindung zu, Liste und Set leeren (Spezifikation 5.4), neuer Stream.
  function openRoom(roomId: string): void {
    currentRoomId = roomId;
    stopStream();
    rebuildMessages(store, [], []);
    listener.onMessagesChanged();
    connect();
  }

  // Beendet alles, zum Beispiel beim Verlassen des Chats.
  function close(): void {
    stopStream();
  }

  const roomConnection: RoomConnection = { openRoom: openRoom, close: close };
  return roomConnection;
}
