import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendMessage } from '../api';
import { addMessage } from '../messageStore';
import type { ChatMessage, MessageStore } from '../messageStore';
import { createRoomConnection } from '../roomConnection';
import type { RoomConnection, RoomConnectionListener } from '../roomConnection';
import ChatScreen from './ChatScreen';

// Ersetzt api.ts und roomConnection.ts durch Attrappen: Der Test schickt nichts ans Netz, öffnet keinen
// Stream und bestimmt selbst, was die Verbindung dem Bildschirm meldet.
vi.mock('../api');
vi.mock('../roomConnection');

const ROOM_ID = '00000000-0000-4000-8000-000000000001';
const OWN_SENDER_ID = 'own-sender-id';

// Die Texte der Meldungen C, D, E und F, wörtlich aus Spezifikation 2.7. Absichtlich nicht aus dem
// Code übernommen: Ein Tippfehler im Code soll auffallen.
const NOTICE_C = 'Der Verlauf konnte nicht geladen werden. Neue Nachrichten erscheinen trotzdem.';
const NOTICE_D = 'Verbindung weg, verbinde neu …';
const NOTICE_E = 'Verlauf wird geladen …';
const NOTICE_F = 'Noch keine Nachrichten in diesem Raum. Schreib die erste!';

// Baut eine Testnachricht. Wer sie geschrieben hat, bestimmt senderId.
function makeMessage(id: string, content: string, senderId: string): ChatMessage {
  return {
    id: id,
    roomId: ROOM_ID,
    senderId: senderId,
    senderName: 'Anna',
    content: content,
    sentAt: new Date(2026, 11, 17, 14, 52).toISOString(),
  };
}

// Der Chat-Bildschirm (Spezifikation 4.2, 4.3): setzt Kopf, Liste, Eingabe und die Meldungen C bis F
// zusammen. Die Verbindung ist nachgebaut: Der Test holt sich den Speicher und den Zuhörer, die
// ChatScreen an createRoomConnection übergibt, und spielt damit selbst die Verbindung.
describe('ChatScreen', () => {
  let connection: RoomConnection;
  let store: MessageStore;
  let listener: RoomConnectionListener;
  let unmount: () => void;

  // Baut vor jedem Test den Bildschirm neu und merkt sich, was er der Verbindung übergeben hat.
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('senderId', OWN_SENDER_ID);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.title = 'Gadu Chat';
    connection = { openRoom: vi.fn(), close: vi.fn() };
    vi.mocked(createRoomConnection).mockReset();
    vi.mocked(createRoomConnection).mockReturnValue(connection);
    vi.mocked(sendMessage).mockReset();
    vi.mocked(sendMessage).mockResolvedValue('accepted');
    const rendered = render(<ChatScreen roomId={ROOM_ID} senderName="Jake" />);
    unmount = rendered.unmount;
    const firstCall = vi.mocked(createRoomConnection).mock.calls[0];
    store = firstCall[0];
    listener = firstCall[1];
  });

  // Lässt eine Nachricht über den Stream kommen: in den Speicher und dem Bildschirm Bescheid sagen.
  function receive(message: ChatMessage) {
    addMessage(store, message);
    act(listener.onMessagesChanged);
  }

  // Meldet eine neue Nachricht aus dem Stream, so wie es die Verbindung tut. Das ändert nur den Titel
  // des Tabs und keinen Zustand von React, darum braucht es kein act.
  function announceStreamMessage(message: ChatMessage) {
    listener.onNewStreamMessage(message);
  }

  // Tippt einen Text ins Eingabefeld.
  function typeText(text: string) {
    const input = screen.getByPlaceholderText('Schreib eine Nachricht …');
    fireEvent.change(input, { target: { value: text } });
  }

  // Lässt die wartenden Antworten des Tests durchlaufen.
  async function waitForPromises() {
    await Promise.resolve();
  }

  // Öffnet den Raum beim Start.
  it('opens the room when it starts', () => {
    expect(createRoomConnection).toHaveBeenCalledTimes(1);
    expect(connection.openRoom).toHaveBeenCalledWith(ROOM_ID);
  });

  // Beim Verlassen des Bildschirms wird die Verbindung geschlossen.
  it('closes the connection when it is removed', () => {
    unmount();

    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  // Der Kopf zeigt # und den Raumnamen, links stehen der Name der App und der eigene Name.
  it('shows the room name in the head and the own name on the left', () => {
    expect(screen.getByText('# Allgemein')).toBeInTheDocument();
    expect(screen.getByText('Gadu Chat')).toBeInTheDocument();
    expect(screen.getByText('Jake')).toBeInTheDocument();
  });

  // Solange der Verlauf nicht da ist, steht Meldung E in der Liste, und Eingabe und Senden gehen schon.
  it('shows notice E while the history is loading and lets the person type', () => {
    expect(screen.getByText(NOTICE_E)).toBeInTheDocument();

    typeText('Hallo');

    expect(screen.getByRole('button', { name: '->' })).toBeEnabled();
  });

  // Ist der Verlauf da, verschwindet Meldung E.
  it('removes notice E when the history is loaded', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));

    act(listener.onHistoryLoaded);

    expect(screen.queryByText(NOTICE_E)).not.toBeInTheDocument();
  });

  // Ist der Verlauf leer und kam noch nichts über den Stream, steht Meldung F da.
  it('shows notice F for an empty room', () => {
    act(listener.onHistoryLoaded);

    expect(screen.getByText(NOTICE_F)).toBeInTheDocument();
    expect(screen.queryByText(NOTICE_E)).not.toBeInTheDocument();
  });

  // Mit der ersten Nachricht verschwindet Meldung F.
  it('removes notice F with the first message', () => {
    act(listener.onHistoryLoaded);

    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));

    expect(screen.queryByText(NOTICE_F)).not.toBeInTheDocument();
  });

  // Die Nachrichten stehen in der Reihenfolge des Speichers.
  it('shows the messages of the store in order', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));
    receive(makeMessage('b', 'Zweite', 'foreign-sender-id'));
    act(listener.onHistoryLoaded);

    const bubbles = document.querySelectorAll('.message-bubble');

    expect(bubbles).toHaveLength(2);
    expect(bubbles[0]).toHaveTextContent('Erste');
    expect(bubbles[1]).toHaveTextContent('Zweite');
  });

  // Eigene Nachrichten (gleiche senderId) und fremde sehen verschieden aus.
  it('marks own and foreign messages differently', () => {
    receive(makeMessage('a', 'Fremd', 'foreign-sender-id'));
    receive(makeMessage('b', 'Eigen', OWN_SENDER_ID));

    const messages = document.querySelectorAll('.message');

    expect(messages[0]).toHaveClass('message-foreign');
    expect(messages[1]).toHaveClass('message-own');
  });

  // Ein Fehler im Verlauf zeigt Meldung C, Meldung E verschwindet, und F kommt nicht dazu.
  it('shows notice C when the history fails', () => {
    act(listener.onHistoryFailed);

    expect(screen.getByText(NOTICE_C)).toBeInTheDocument();
    expect(screen.queryByText(NOTICE_E)).not.toBeInTheDocument();
    expect(screen.queryByText(NOTICE_F)).not.toBeInTheDocument();
  });

  // Beim nächsten erfolgreichen Verlauf verschwindet Meldung C.
  it('removes notice C after the next successful history', () => {
    act(listener.onHistoryFailed);

    act(listener.onHistoryLoaded);

    expect(screen.queryByText(NOTICE_C)).not.toBeInTheDocument();
  });

  // Meldet der Stream einen Fehler, steht Meldung D oben, und die Nachrichten bleiben stehen.
  it('shows notice D when the connection is lost and keeps the messages', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));
    act(listener.onHistoryLoaded);

    act(listener.onConnectionLost);

    expect(screen.getByText(NOTICE_D)).toBeInTheDocument();
    expect(screen.getByText('Erste')).toBeInTheDocument();
  });

  // Steht der Stream wieder, ist Meldung D weg.
  it('removes notice D when the connection is back', () => {
    act(listener.onConnectionLost);

    act(listener.onConnected);

    expect(screen.queryByText(NOTICE_D)).not.toBeInTheDocument();
  });

  // Nach dem Neuverbinden bleibt die alte Liste stehen, bis der neue Verlauf da ist: Es erscheint
  // keine Meldung E, und die Nachrichten verschwinden nicht.
  it('keeps the old list after reconnecting and shows no notice E', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));
    act(listener.onHistoryLoaded);
    act(listener.onConnectionLost);

    act(listener.onConnected);

    expect(screen.getByText('Erste')).toBeInTheDocument();
    expect(screen.queryByText(NOTICE_E)).not.toBeInTheDocument();
  });

  // Die eigene Nachricht erscheint erst, wenn sie über den Stream kommt, nicht schon beim 202.
  it('shows an own message only when it comes through the stream', async () => {
    act(listener.onHistoryLoaded);
    typeText('Hallo zusammen');

    fireEvent.click(screen.getByRole('button', { name: '->' }));
    await act(waitForPromises);

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Hallo zusammen')).not.toBeInTheDocument();

    receive(makeMessage('x', 'Hallo zusammen', OWN_SENDER_ID));

    expect(screen.getByText('Hallo zusammen')).toBeInTheDocument();
  });

  // Gesendet wird mit dem offenen Raum, der eigenen senderId und dem Namen aus der Anmeldung.
  it('sends with the open room, the own senderId and the name', async () => {
    typeText('Hallo');

    fireEvent.click(screen.getByRole('button', { name: '->' }));
    await act(waitForPromises);

    expect(sendMessage).toHaveBeenCalledWith({
      roomId: ROOM_ID,
      senderId: OWN_SENDER_ID,
      senderName: 'Jake',
      content: 'Hallo',
    });
  });

  // Klickt in der Raumliste auf einen Raum.
  function clickRoom(roomName: string) {
    fireEvent.click(screen.getByRole('button', { name: roomName }));
  }

  // Die Raumliste zeigt den offenen Raum hervorgehoben.
  it('highlights the open room in the room list', () => {
    expect(screen.getByRole('button', { name: 'Allgemein' })).toHaveAttribute('aria-current', 'true');
  });

  // Ein Klick auf einen anderen Raum schliesst den alten Stream und öffnet den des neuen Raums.
  it('closes the old stream and opens the new room after a click on another room', () => {
    clickRoom('Gaming');

    expect(connection.close).toHaveBeenCalledTimes(1);
    expect(createRoomConnection).toHaveBeenCalledTimes(2);
    expect(connection.openRoom).toHaveBeenLastCalledWith('00000000-0000-4000-8000-000000000002');
    expect(screen.getByText('# Gaming')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gaming' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Allgemein' })).not.toHaveAttribute('aria-current');
  });

  // Der neue Raum wird als lastRoomId im sessionStorage gemerkt.
  it('stores the new room as lastRoomId', () => {
    clickRoom('Musik');

    expect(sessionStorage.getItem('lastRoomId')).toBe('00000000-0000-4000-8000-000000000003');
  });

  // Ein Klick auf den schon offenen Raum tut nichts: kein neuer Stream, keine neue Liste.
  it('does nothing when the open room is clicked again', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));

    clickRoom('Allgemein');

    expect(createRoomConnection).toHaveBeenCalledTimes(1);
    expect(connection.close).not.toHaveBeenCalled();
    expect(screen.getByText('Erste')).toBeInTheDocument();
  });

  // Der neue Raum bekommt einen leeren Speicher, die Nachrichten des alten Raums erscheinen nicht.
  it('starts the new room with an empty store and shows no message of the old room', () => {
    receive(makeMessage('a', 'Erste', 'foreign-sender-id'));
    act(listener.onHistoryLoaded);

    clickRoom('Gaming');

    const newStore = vi.mocked(createRoomConnection).mock.calls[1][0];
    expect(newStore).not.toBe(store);
    expect(newStore.messages).toHaveLength(0);
    expect(newStore.knownIds.size).toBe(0);
    expect(screen.queryByText('Erste')).not.toBeInTheDocument();
  });

  // Im neuen Raum steht wieder Meldung E, bis sein Verlauf da ist. Meldungen D und C vom alten Raum
  // sind weg.
  it('starts the new room with notice E and without notices C and D', () => {
    act(listener.onConnectionLost);
    act(listener.onHistoryFailed);

    clickRoom('Gaming');

    expect(screen.getByText(NOTICE_E)).toBeInTheDocument();
    expect(screen.queryByText(NOTICE_D)).not.toBeInTheDocument();
    expect(screen.queryByText(NOTICE_C)).not.toBeInTheDocument();
  });

  // Meldet die Verbindung des alten Raums nach dem Wechsel noch etwas, erscheint es nicht im neuen Raum.
  it('ignores what the connection of the old room reports after the switch', () => {
    const oldStore = store;
    const oldListener = listener;

    clickRoom('Gaming');
    addMessage(oldStore, makeMessage('late', 'Zu spaet', 'foreign-sender-id'));
    act(oldListener.onMessagesChanged);
    act(oldListener.onHistoryLoaded);

    expect(screen.queryByText('Zu spaet')).not.toBeInTheDocument();
    expect(screen.getByText(NOTICE_E)).toBeInTheDocument();
  });

  // Gesendet wird nach dem Wechsel in den neuen Raum.
  it('sends into the new room after the switch', async () => {
    clickRoom('Gaming');
    typeText('Hallo Gaming');

    fireEvent.click(screen.getByRole('button', { name: '->' }));
    await act(waitForPromises);

    expect(sendMessage).toHaveBeenCalledWith({
      roomId: '00000000-0000-4000-8000-000000000002',
      senderId: OWN_SENDER_ID,
      senderName: 'Jake',
      content: 'Hallo Gaming',
    });
  });

  // Eine neue fremde Nachricht aus dem Stream bei verstecktem Tab setzt die Zahl in den Titel (Spezifikation 6.2).
  it('puts the count into the tab title for a foreign stream message while the tab is hidden', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });

    announceStreamMessage(makeMessage('a', 'Hallo', 'foreign-sender-id'));

    expect(document.title).toBe('(1) Gadu Chat');
  });

  // Eine eigene Nachricht aus dem Stream zählt nicht, auch bei verstecktem Tab.
  it('does not put an own stream message into the tab title', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });

    announceStreamMessage(makeMessage('a', 'Hallo', OWN_SENDER_ID));

    expect(document.title).toBe('Gadu Chat');
  });

  // Beim Verlassen des Chatbereichs (zum Beispiel beim Raumwechsel) ist der Titel wieder «Gadu Chat».
  it('resets the tab title when the room is left', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    announceStreamMessage(makeMessage('a', 'Hallo', 'foreign-sender-id'));

    unmount();

    expect(document.title).toBe('Gadu Chat');
  });
});
