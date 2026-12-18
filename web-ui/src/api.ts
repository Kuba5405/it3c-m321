import type { ChatMessage } from './messageStore';

// Die vier Felder, die die Seite beim Senden selbst setzt (Spezifikation 2.3). id und sentAt
// vergibt der Server.
export type SendRequest = {
  roomId: string;
  senderId: string;
  senderName: string;
  content: string;
};

// Was beim Senden herauskommt. Mehr braucht die Seite nicht zu wissen:
// accepted = angenommen (202), rejected = abgelehnt (400, Meldung A),
// failed = jeder andere Fall (Meldung B).
export type SendResult = 'accepted' | 'rejected' | 'failed';

// Wie viele Nachrichten die Seite beim Verlauf verlangt (Spezifikation 2.5).
const HISTORY_LIMIT = 50;

// Schickt eine Nachricht an den Server. Relative Pfade ohne Host und Port: Die Seite und
// das Gateway haben dieselbe Adresse. Bei einem Fehler entscheidet nur der Statuscode, der
// Body wird nie gelesen. Eine Verbindung ohne Antwort (fetch wirft) zählt wie ein Ausfall.
export async function sendMessage(request: SendRequest): Promise<SendResult> {
  const requestBody = JSON.stringify(request);
  let response: Response;
  try {
    response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody,
    });
  } catch (error) {
    return 'failed';
  }
  if (response.status === 202) {
    return 'accepted';
  }
  if (response.status === 400) {
    return 'rejected';
  }
  return 'failed';
}

// Holt die neuesten Nachrichten eines Raums, die älteste zuerst (Spezifikation 2.5). Bei
// 200 kommt das Array zurück. Bei jedem anderen Status und bei einem Netzfehler gibt es
// einen Fehler, den der Aufrufer in Meldung C übersetzt.
export async function fetchHistory(roomId: string): Promise<ChatMessage[]> {
  const url = '/api/messages?roomId=' + roomId + '&limit=' + HISTORY_LIMIT;
  const response = await fetch(url);
  if (response.status !== 200) {
    throw new Error('History request failed with status ' + response.status);
  }
  const messages: ChatMessage[] = await response.json();
  return messages;
}
