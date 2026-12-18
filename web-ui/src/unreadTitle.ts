import type { ChatMessage } from './messageStore';

// Der Titel des Tabs, wenn nichts Neues da ist (Spezifikation 4.1).
const BASE_TITLE = 'Gadu Chat';

// So lange steht jede Hälfte des Wechsels im Titel: eine Sekunde (Spezifikation 6.2).
const BLINK_INTERVAL_MS = 1000;

// Die zwei Dinge, die der Chat mit dem blinkenden Tab tut: eine Nachricht aus dem Stream melden und
// aufhören.
export type UnreadTitle = {
  // Meldet eine neue Nachricht aus dem Stream. Sie zählt nur, wenn sie von jemand anderem ist und der
  // Tab im Hintergrund liegt.
  onStreamMessage: (message: ChatMessage) => void;
  // Hört auf: Titel zurücksetzen, Wechsel anhalten, nicht mehr auf den Tab hören.
  stop: () => void;
};

// Baut den blinkenden Tab (Spezifikation 6.2). Liegt der Tab im Hintergrund (document.hidden) und
// kommen neue fremde Nachrichten aus dem Stream, wechselt der Titel jede Sekunde zwischen «(3) Gadu
// Chat» und «Gadu Chat». Wird der Tab sichtbar, ist der Zähler 0 und der Titel wieder «Gadu Chat».
//
// Gezählt wird nur, was von aussen über onStreamMessage gemeldet wird. Wer es aufruft, sorgt dafür,
// dass nur neue Nachrichten aus dem Stream ankommen, nie der Verlauf und nie der Neuaufbau der Liste.
// Eigene Nachrichten erkennt die Funktion an ownSenderId.
export function createUnreadTitle(ownSenderId: string): UnreadTitle {
  let unreadCount = 0;
  let isCountShown = false;
  let blinkTimer: ReturnType<typeof setInterval> | null = null;

  // Setzt den Titel je nach Phase: mit Zahl oder ohne.
  function showTitle(): void {
    if (isCountShown) {
      document.title = '(' + unreadCount + ') ' + BASE_TITLE;
    } else {
      document.title = BASE_TITLE;
    }
  }

  // Wechselt zur anderen Hälfte und zeigt sie.
  function toggleTitle(): void {
    isCountShown = !isCountShown;
    showTitle();
  }

  // Zählt von vorn und stellt den Titel zurück: Zähler 0, Wechsel anhalten.
  function reset(): void {
    unreadCount = 0;
    isCountShown = false;
    if (blinkTimer !== null) {
      clearInterval(blinkTimer);
      blinkTimer = null;
    }
    document.title = BASE_TITLE;
  }

  // Der Browser meldet, dass der Tab sichtbar oder versteckt wurde. Sichtbar heisst: alles zurück.
  function handleVisibilityChange(): void {
    if (!document.hidden) {
      reset();
    }
  }

  // Meldet eine neue Nachricht aus dem Stream. Eigene Nachrichten und Nachrichten bei sichtbarem
  // Tab zählen nicht. Die erste Nachricht zeigt die Zahl sofort und startet den Wechsel.
  function onStreamMessage(message: ChatMessage): void {
    if (message.senderId === ownSenderId) {
      return;
    }
    if (!document.hidden) {
      return;
    }
    unreadCount = unreadCount + 1;
    if (blinkTimer === null) {
      isCountShown = true;
      blinkTimer = setInterval(toggleTitle, BLINK_INTERVAL_MS);
    }
    showTitle();
  }

  // Hört auf den Tab auf und räumt alles auf.
  function stop(): void {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    reset();
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);

  return { onStreamMessage: onStreamMessage, stop: stop };
}
