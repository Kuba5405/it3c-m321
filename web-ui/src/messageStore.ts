// Eine Nachricht, wie der Server sie liefert, im Stream genauso wie im Verlauf (Spezifikation 2.2).
// sentAt bleibt ein Text: Es wird nur angezeigt, nie zum Vergleichen benutzt.
export type ChatMessage = {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  content: string;
  sentAt: string;
};

// Die Nachrichtenliste eines Raums und das Set aller ids, die in ihr stehen. Beide gehören
// zusammen und werden nur in diesem Modul verändert.
export type MessageStore = {
  messages: ChatMessage[];
  knownIds: Set<string>;
};

// Erzeugt eine leere Liste mit leerem Set.
export function createMessageStore(): MessageStore {
  const store: MessageStore = {
    messages: [],
    knownIds: new Set<string>(),
  };
  return store;
}

// Die eine Stelle, durch die jede Nachricht in die Liste muss, ob sie aus dem Stream oder
// aus dem Verlauf kommt (Spezifikation 5.2). Nur die id entscheidet, ob sie schon da ist,
// nicht sentAt: Es hat im Stream neun Nachkommastellen und im Verlauf sechs (2.2). Die
// Nachricht wird unten angehängt, es wird nie sortiert. Gibt true zurück, wenn sie neu
// war, und false, wenn die id schon bekannt ist.
export function addMessage(store: MessageStore, message: ChatMessage): boolean {
  const isKnown = store.knownIds.has(message.id);
  if (isKnown) {
    return false;
  }
  store.knownIds.add(message.id);
  store.messages.push(message);
  return true;
}

// Baut die Liste nach einer Neuverbindung oder einem Raumwechsel neu auf (Spezifikation
// 5.2 und 5.5): zuerst der Verlauf, danach die Nachrichten «seit dem Verbinden». Die alte
// Liste wird ersetzt und nicht ergänzt. Die verpassten Nachrichten sind älter als die, die
// live kamen, unten anhängen würde die Reihenfolge stören. Beide Teile gehen durch
// addMessage, darum kommt eine Nachricht, die in beiden steht, nur einmal vor.
export function rebuildMessages(
  store: MessageStore,
  history: ChatMessage[],
  sinceConnecting: ChatMessage[],
): void {
  store.messages = [];
  store.knownIds = new Set<string>();
  for (const message of history) {
    addMessage(store, message);
  }
  for (const message of sinceConnecting) {
    addMessage(store, message);
  }
}
