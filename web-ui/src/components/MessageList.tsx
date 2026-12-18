import { useEffect, useRef } from 'react';
import type { UIEvent } from 'react';
import { isNearBottom } from '../isNearBottom';
import type { ChatMessage } from '../messageStore';
import MessageBubble from './MessageBubble';

// Was MessageList von aussen braucht: die Nachrichten (die älteste zuerst), die eigene senderId und
// einen Zähler. Wenn der Zähler grösser wird, springt die Liste ganz nach unten: So lässt der
// Chat-Bildschirm sie nach dem Laden des Verlaufs zur neuesten Nachricht springen (Schritt 16).
type MessageListProps = {
  messages: ChatMessage[];
  ownSenderId: string;
  jumpToBottomCount: number;
};

// Die Nachrichtenliste (Spezifikation 4.2): zeigt die Nachrichten in der Reihenfolge, in der sie
// übergeben werden, die älteste oben. Sortiert wird nie, das hat schon der Speicher entschieden.
//
// Scrollen: Kommt eine neue Nachricht und die Liste war unten, scrollt sie mit. Hat die Person
// hochgescrollt, bleibt sie stehen. «War unten» merkt sich die Liste bei jedem Scrollen in
// wasAtBottom. Würde sie erst nach dem Neuzeichnen fragen, wäre die Liste durch die neue Nachricht
// schon länger geworden und fälschlich «nicht unten».
export default function MessageList({ messages, ownSenderId, jumpToBottomCount }: MessageListProps) {
  const listElement = useRef<HTMLDivElement>(null);
  const wasAtBottom = useRef(true);

  // Merkt sich bei jedem Scrollen der Person, ob die Liste jetzt unten ist.
  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const list = event.currentTarget;
    wasAtBottom.current = isNearBottom(list.scrollTop, list.clientHeight, list.scrollHeight);
  }

  // Scrollt ganz nach unten.
  function scrollToBottom() {
    const list = listElement.current;
    if (list === null) {
      return;
    }
    list.scrollTop = list.scrollHeight;
  }

  // Läuft nach jeder Änderung der Nachrichten: scrollt mit, wenn die Liste unten war.
  function followNewMessages() {
    if (wasAtBottom.current) {
      scrollToBottom();
    }
  }

  // Läuft, wenn der Chat-Bildschirm den Zähler erhöht: springt immer nach unten, auch wenn die
  // Person vorher weiter oben war. Danach gilt die Liste wieder als unten.
  function jumpToBottom() {
    scrollToBottom();
    wasAtBottom.current = true;
  }

  useEffect(followNewMessages, [messages.length]);
  useEffect(jumpToBottom, [jumpToBottomCount]);

  const bubbles = [];
  for (const message of messages) {
    const bubble = <MessageBubble key={message.id} message={message} ownSenderId={ownSenderId} />;
    bubbles.push(bubble);
  }

  return (
    <div className="message-list" ref={listElement} onScroll={handleScroll}>
      {bubbles}
    </div>
  );
}
