import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from './messageStore';
import { createUnreadTitle } from './unreadTitle';
import type { UnreadTitle } from './unreadTitle';

const OWN_SENDER_ID = 'own-sender-id';

// Baut eine Testnachricht. Von wem sie kommt, bestimmt senderId.
function makeMessage(id: string, senderId: string): ChatMessage {
  return {
    id: id,
    roomId: '00000000-0000-4000-8000-000000000001',
    senderId: senderId,
    senderName: 'Ben',
    content: 'Hallo',
    sentAt: '2026-12-17T13:00:00.000000Z',
  };
}

// Tut so, als wäre der Tab im Hintergrund (hidden gleich true) oder sichtbar (hidden gleich false) und
// meldet das mit dem Ereignis visibilitychange, so wie es der Browser tut.
function setTabHidden(isHidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: isHidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

// Der blinkende Tab (Spezifikation 6.2): Liegt der Tab im Hintergrund und kommen neue fremde Nachrichten
// aus dem Stream, wechselt der Titel jede Sekunde zwischen «(n) Gadu Chat» und «Gadu Chat». Die Tests
// laufen mit angehaltener Uhr und einem nachgebauten document.hidden.
describe('unreadTitle', () => {
  let unreadTitle: UnreadTitle;

  // Baut vor jedem Test alles neu: angehaltene Uhr, Tab im Vordergrund, Titel «Gadu Chat».
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.title = 'Gadu Chat';
    unreadTitle = createUnreadTitle(OWN_SENDER_ID);
  });

  // Räumt nach jedem Test auf: Titelwechsel stoppen, echte Uhr zurück.
  afterEach(() => {
    unreadTitle.stop();
    vi.useRealTimers();
  });

  // Ohne Nachricht bleibt der Titel, wie er ist, auch bei verstecktem Tab.
  it('leaves the title alone while no message comes in', () => {
    setTabHidden(true);

    vi.advanceTimersByTime(3000);

    expect(document.title).toBe('Gadu Chat');
  });

  // Eine neue fremde Nachricht bei verstecktem Tab: Der Titel zeigt sofort die Zahl und wechselt dann jede Sekunde.
  it('counts a foreign message while the tab is hidden and blinks every second', () => {
    setTabHidden(true);

    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));
    expect(document.title).toBe('(1) Gadu Chat');

    vi.advanceTimersByTime(1000);
    expect(document.title).toBe('Gadu Chat');

    vi.advanceTimersByTime(1000);
    expect(document.title).toBe('(1) Gadu Chat');
  });

  // Bei zwei Nachrichten steht die Zahl 2 im Titel.
  it('counts two messages as 2', () => {
    setTabHidden(true);

    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));
    unreadTitle.onStreamMessage(makeMessage('b', 'ben-id'));

    expect(document.title).toBe('(2) Gadu Chat');
  });

  // Eine Nachricht, die erst im Wechsel «Gadu Chat» kommt, zeigt beim nächsten Mal die neue Zahl.
  it('shows the new count in the next blink phase', () => {
    setTabHidden(true);
    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));
    vi.advanceTimersByTime(1000);

    unreadTitle.onStreamMessage(makeMessage('b', 'ben-id'));
    vi.advanceTimersByTime(1000);

    expect(document.title).toBe('(2) Gadu Chat');
  });

  // Eigene Nachrichten zählen nicht.
  it('does not count an own message', () => {
    setTabHidden(true);

    unreadTitle.onStreamMessage(makeMessage('a', OWN_SENDER_ID));

    expect(document.title).toBe('Gadu Chat');
    expect(vi.getTimerCount()).toBe(0);
  });

  // Bei sichtbarem Tab zählt keine Nachricht.
  it('does not count a message while the tab is visible', () => {
    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));

    expect(document.title).toBe('Gadu Chat');
    expect(vi.getTimerCount()).toBe(0);
  });

  // Wird der Tab sichtbar, ist der Zähler 0, das Wechseln stoppt, und der Titel ist «Gadu Chat».
  it('resets and stops blinking when the tab becomes visible', () => {
    setTabHidden(true);
    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));
    unreadTitle.onStreamMessage(makeMessage('b', 'ben-id'));

    setTabHidden(false);
    expect(document.title).toBe('Gadu Chat');

    vi.advanceTimersByTime(5000);
    expect(document.title).toBe('Gadu Chat');
  });

  // Nach dem Sichtbarwerden fängt der Zähler bei 0 an: Die nächste Nachricht im Hintergrund ist die Nummer 1.
  it('starts again from 1 after the tab was visible', () => {
    setTabHidden(true);
    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));
    unreadTitle.onStreamMessage(makeMessage('b', 'ben-id'));
    setTabHidden(false);

    setTabHidden(true);
    unreadTitle.onStreamMessage(makeMessage('c', 'ben-id'));

    expect(document.title).toBe('(1) Gadu Chat');
  });

  // Mit stop() ist alles weg: Der Titel ist «Gadu Chat», der Wechsel läuft nicht mehr, und ein
  // späteres Sichtbarwerden macht nichts mehr.
  it('cleans up completely when stopped', () => {
    setTabHidden(true);
    unreadTitle.onStreamMessage(makeMessage('a', 'ben-id'));

    unreadTitle.stop();
    expect(document.title).toBe('Gadu Chat');

    vi.advanceTimersByTime(5000);
    expect(document.title).toBe('Gadu Chat');
    expect(vi.getTimerCount()).toBe(0);
  });
});
