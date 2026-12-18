# Spezifikation: Chat-Oberfläche

**Stand:** 17.12.2026 · **Bezug:** [`PLANUNG.md`](../PLANUNG.md) Abschnitte 2.2 (Clients),
3.1 (Container-Übersicht) und 3.4 (Nachrichtenfluss), Bewertung 3 ·
**Gegenstück:** `plan-chat-oberflaeche.md`

Diese Spezifikation beschreibt die Chat-Oberfläche, das Gateway und einen Lese-Endpunkt für den
Verlauf. Eine Mitschülerin soll die Oberfläche allein mit diesem Dokument bauen können.

**Was gelesen und was gemessen ist.** Alles über den bestehenden Code stammt aus dem Quelltext
(Stand des Codes beim Schreiben: Commit `40b5a3d`, damals gab es die Oberfläche noch nicht).
Gemessen wurde danach, am 18.12.2026 auf dem Stand `d8de679`. Das Ergebnis steht in 7.11, was
gemessen wurde und was nicht, in 8.2. Die Abschnitte davor sagen es nicht jedes Mal dazu.

---

## 1. Zweck und Technologie

### 1.1 Was fehlt heute

Senden und Verteilen sind fertig: Der `chat-service` nimmt Nachrichten an und schickt jede sofort an
alle, die gerade mit demselben Raum verbunden sind. Trotzdem kann niemand chatten:

- **Es gibt keine Oberfläche.** Heute sieht nur ein Testskript die Nachrichten
  (`scripts/verify-live-delivery.sh`).
- **Der Browser erreicht den `chat-service` nicht.** In `docker-compose.yml` veröffentlicht kein
  Dienst einen Port. Das ist gewollt, nur ein Gateway soll später Port 8080 öffnen, als einziger
  Eingang von aussen.
- **Der Verlauf lässt sich nicht lesen.** Die Nachrichten liegen zwar in Postgres, aber nur der
  `batch-writer` benutzt die Datenbank, und zwar zum Schreiben. Der `chat-service` hat keine
  Verbindung zu ihr und darum keinen Endpunkt für den Verlauf. Wer einen Raum öffnet, sieht deshalb
  nur Nachrichten, die ab jetzt kommen.

### 1.2 Was danach möglich ist

- **Chatten im Browser.** Man gibt einen Namen ein, wählt einen Raum und schreibt. Was andere im selben Raum schreiben, erscheint sofort, auch in einem zweiten Fenster daneben.
- **Ein Eingang von aussen.** Alles läuft über `http://localhost:8080`. Nur das Gateway veröffentlicht diesen Port, alle anderen Dienste bleiben im internen Netz.
- **Verlauf beim Öffnen.** Wer einen Raum öffnet, sieht auch die Nachrichten von vorher, die älteste oben, jede mit Absender und Uhrzeit.
- **Start mit einem Befehl.** Ist die `.env` einmal angelegt (`cp .env.example .env`), startet der Stack mit einem Befehl: `docker compose up -d --build`. Auf dem Rechner ist ausser Docker nichts nötig.

### 1.3 Technologie

Die Oberfläche baue ich mit React, TypeScript und Vite, weil ich diese Werkzeuge im Praktikum täglich benutze und React die Seite in kleine Bausteine aufteilt, die man einzeln lesen und erklären kann. Den Build-Schritt, den React anders als schlichtes JavaScript braucht, übernimmt wie beim `chat-service` eine eigene Build-Stufe im Dockerfile; der Rechner braucht darum weder npm noch Java. Die Seite liefert ein eigener Dienst `web-ui` aus, damit das Gateway, ein nginx, nur Anfragen weiterreicht und keinen eigenen Build braucht.

### 1.4 Was nicht dazugehört

| Nicht Teil | Warum nicht |
|---|---|
| Keycloak und Login | Ein Login bräuchte einen weiteren Dienst und eine Prüfung bei jeder Anfrage. Bewertung 3 verlangt nur einen eingetippten Namen, und Keycloak bleibt die Vorgabe aus `CLAUDE.md` für später. Bis dahin beweist der Name nicht, wer jemand ist. |
| Räume anlegen und Mitglieder einladen | Dafür bräuchte es Tabellen für Räume und Mitglieder und eine Prüfung, wer in welchen Raum darf. Heute kennt die Datenbank nur die Tabelle `message` mit einer Raum-UUID (`postgres/init.sql`). Die Oberfläche zeigt darum eine feste Liste von Räumen. |
| JavaFX-Client | Geprüft wird nur im Browser, ein zweiter Client wäre eine zweite Oberfläche ohne Nutzen für diese Abgabe. In `PLANUNG.md` (Abschnitt 6, Schritt 7) ist er ohnehin als Kür markiert. |
| Änderungen am Backend, die die Oberfläche nicht braucht | Bewertung 3 erlaubt nur Änderungen, die die Oberfläche wirklich braucht, und jede muss begründet sein. Der Lese-Endpunkt für den Verlauf aus 1.1 ist so eine Änderung: Ohne ihn zeigt die Oberfläche keinen Verlauf. |

---

## 2. Vertrag

Dieses Kapitel legt fest, welche Aufrufe die Seite an den Server schickt und was zurückkommt. Vier
Entscheidungen gelten für das ganze Kapitel:

- **Der `chat-service` liest den Verlauf aus Postgres.** Die Seite schickt ihm schon alle Anfragen
  zu Nachrichten, ein eigener Dienst nur zum Lesen wäre ein weiterer Container. Er liest aus Postgres
  und nicht aus dem Replay-Puffer, weil der Puffer nur 1000 Nachrichten für alle Räume im Speicher
  hält und nach jedem Neustart leer ist. Er liefert die letzten 50 Nachrichten eines Raums und nie
  mehr als 200, damit eine Abfrage klein bleibt. Ältere Nachrichten lassen sich nicht nachladen.
- **Das Gateway hat das Präfix `/api`.** Daran erkennt es, ob eine Anfrage an den `chat-service`
  geht oder an `web-ui`. Es schneidet `/api` vor dem Weiterleiten ab, darum behält der
  `chat-service` seine Pfade (`/messages`, `/stream`).
- **Die Seite erzeugt die `senderId` selbst.** Ohne Login kann der Server keine vergeben. Die Seite
  erzeugt beim ersten Laden eine zufällige UUID und speichert sie im `sessionStorage`. So hat jeder
  neu geöffnete Tab seine eigene `senderId`, auch zwei Fenster im selben Browser. Zwei Grenzen folgen
  daraus: «Tab duplizieren» kopiert den `sessionStorage` und damit die `senderId`, und wer einen Tab
  schliesst und neu öffnet, bekommt eine neue `senderId`, seine alten Nachrichten erscheinen dann
  als fremd.
- **Die Räume stehen fest im Code der Seite**, in `web-ui/src/rooms.ts`, jeder mit Namen und UUID.
  Die Datenbank kennt keine Räume, nur ihre UUID. Es sind 8 Räume: Allgemein, Gaming, Musik, Arbeit,
  Sport, Filme, Random und Coding, mit den UUIDs `00000000-0000-4000-8000-000000000001` bis
  `…-000000000008` in dieser Reihenfolge. Die UUIDs sind von Hand gewählt, damit man sie leicht lesen
  und im Test eintippen kann.

### 2.1 Überblick

Der Browser spricht nur mit dem Gateway unter `http://localhost:8080`. Die Seite braucht genau diese
vier Aufrufe:

| Methode | Pfad am Gateway | Dienst und Pfad im Docker-Netz | Zweck |
|---|---|---|---|
| `GET` | `/` und jeder Pfad, der nicht mit `/api/` beginnt | `web-ui:80`, gleicher Pfad | Seite und ihre Dateien laden |
| `POST` | `/api/messages` | `chat-service:8080` `/messages` | Nachricht senden |
| `GET` | `/api/stream?roomId=…` | `chat-service:8080` `/stream?roomId=…` | Neue Nachrichten eines Raums live empfangen |
| `GET` | `/api/messages?roomId=…&limit=…` | `chat-service:8080` `/messages?roomId=…&limit=…` | Verlauf eines Raums holen (**neu**) |

Senden und Verlauf haben denselben Pfad `/messages`. Sie unterscheiden sich nur in der Methode:
`POST` schickt eine Nachricht, `GET` holt Nachrichten.

Massgeblich ist der Schrägstrich nach `api`: Nur Pfade, die mit `/api/` beginnen, gehen an den
`chat-service`. `/api` allein ist kein Aufruf der Seite und geht wie jeder andere Pfad an `web-ui`.

### 2.2 Nachricht

Eine Nachricht hat sechs Felder. Sie stammen aus dem Record `ChatMessage` im `chat-service`.

| Feld | Typ im JSON | Wer setzt es | Bedeutung |
|---|---|---|---|
| `id` | UUID als Text | Server | Kennung der Nachricht, im ganzen System eindeutig |
| `roomId` | UUID als Text | Seite | Raum, in den die Nachricht geschrieben wurde |
| `senderId` | Text | Seite | Kennung des Absenders. Die Seite schickt eine UUID, der Server nimmt aber jeden nicht leeren Text an |
| `senderName` | Text | Seite | Name, den der Absender bei der Anmeldung eingetippt hat |
| `content` | Text | Seite | Der Text der Nachricht |
| `sentAt` | Zeitpunkt als Text, ISO-8601 in UTC | Server | Wann der `chat-service` die Nachricht angenommen hat |

**Beim Senden** schickt die Seite nur die vier Felder, die sie selbst setzt: `roomId`, `senderId`,
`senderName` und `content`. Alle vier sind Pflicht und dürfen nicht leer sein (`SendMessageRequest`).
«Nicht leer» heisst hier: mindestens ein Zeichen, das kein Leerzeichen ist (`@NotBlank`). Eine
Nachricht nur aus Leerzeichen lehnt der Server darum genauso ab wie eine leere. `id` und `sentAt`
schickt die Seite nicht mit, beides vergibt der Server.

**Beim Empfangen**, im Stream genauso wie im Verlauf, kommen immer alle sechs Felder.

Beispiel einer empfangenen Nachricht:

```json
{
  "id": "5d3b8a0e-6f1c-4a52-9b7e-2c4d1e8f0a61",
  "roomId": "00000000-0000-4000-8000-000000000001",
  "senderId": "b7e2c9d4-1a3f-4e6b-8c5d-9f0a2b4c6d8e",
  "senderName": "Anna",
  "content": "Hallo zusammen",
  "sentAt": "2026-12-17T20:15:03.713518425Z"
}
```

**Zwei Dinge, die man leicht übersieht:**

- **Nur `id` ist eindeutig.** Der `chat-service` vergibt `sentAt` mit bis zu 9 Nachkommastellen
  (gemessen am 01.10.2026 an der Queue, `spec-batch-writer.md` 2.4). Der Stream bekommt dasselbe
  Objekt. Postgres speichert nur 6 Stellen und rundet die letzten drei
  (`spec-batch-writer.md` 2.2), also hat `sentAt` im Verlauf höchstens 6. Dieselbe Nachricht kann
  darum zwei leicht verschiedene `sentAt` haben. Ob zwei Nachrichten dieselbe sind, erkennt man nur
  an der `id`.
- **`sentAt` ist in UTC** (das `Z` am Ende). Die Seite zeigt daraus Stunde und Minute in der Ortszeit
  des Browsers an.

### 2.3 Senden

**Pfad:** `POST /api/messages` am Gateway, `POST /messages` am `chat-service` (2.1).

**Anfrage:** Header `Content-Type: application/json`, im Body die vier Felder aus 2.2, die die Seite
setzt:

| Feld | Regel | Woher die Seite es hat |
|---|---|---|
| `roomId` | UUID | Raum, der gerade offen ist |
| `senderId` | nicht leer | `sessionStorage` |
| `senderName` | nicht leer | Name aus der Anmeldung, `sessionStorage` |
| `content` | nicht leer | Eingabefeld, ohne Leerzeichen am Anfang und am Ende |

Beispiel:

```json
{"roomId":"00000000-0000-4000-8000-000000000001","senderId":"b7e2c9d4-1a3f-4e6b-8c5d-9f0a2b4c6d8e","senderName":"Anna","content":"Hallo zusammen"}
```

**Länge:** Die Seite sendet höchstens 2000 Zeichen. Gezählt wird mit `length` in JavaScript, ein
Emoji zählt darum als zwei Zeichen. Der Server prüft die Länge nicht, beim Senden bleibt er
unverändert.

**Antworten:** Bei einem Fehler entscheidet die Seite nur nach dem Statuscode, den Body liest sie
nicht. Die Texte der Meldungen stehen in 2.7.

| Status | Body | Bedeutung | Was die Seite tut |
|---|---|---|---|
| `202` | `{"id":"…","sentAt":"…"}` | Angenommen und an RabbitMQ übergeben, aber noch nicht in der Datenbank | Eingabefeld leeren, Meldung A oder B ausblenden. Die Nachricht selbst erscheint erst, wenn sie über den Stream kommt |
| `400` | Fehlerbeschreibung von Spring (JSON) | Ein Feld fehlt oder ist leer, oder `roomId` ist keine UUID. Bei der Seite nur ein Programmfehler | Meldung A, der Text bleibt im Eingabefeld |
| `503` | Text «Nachricht nicht gesendet: der Broker ist nicht erreichbar.» | Der `chat-service` läuft, erreicht aber RabbitMQ nicht | Meldung B, der Text bleibt im Eingabefeld |
| `502` oder `504` | Fehlerseite von nginx | Das Gateway erreicht den `chat-service` nicht, zum Beispiel weil er gestoppt ist (`502`) oder nicht innerhalb von 60 Sekunden antwortet (`504`) | Meldung B, der Text bleibt im Eingabefeld |
| keine Antwort oder jeder andere Status | – | Gateway nicht erreichbar oder unerwarteter Fehler | Meldung B, der Text bleibt im Eingabefeld |

### 2.4 Stream

**Pfad:** `GET /api/stream?roomId=<UUID>` am Gateway, `GET /stream?roomId=<UUID>` am `chat-service`
(2.1). Ohne Body.

**Anfrage:** Die Seite öffnet den Stream mit `EventSource`. Der Server kennt einen freiwilligen Header
`Last-Event-ID` mit der `id` der letzten Nachricht, die der Browser schon hat. **Die Seite schickt
diesen Header nie.** Dafür muss sie aufpassen: `EventSource` verbindet nach einem Abbruch von selbst
neu und setzt `Last-Event-ID` dabei automatisch. Die Seite schliesst den Stream darum bei jedem
Fehler sofort selbst (`close()`) und öffnet später einen neuen. Ein neuer `EventSource` schickt den
Header nicht.

**Antwort bei Erfolg:** Status `200` mit `Content-Type: text/event-stream`. Die Verbindung bleibt
offen. Als Erstes kommt eine Kommentarzeile, danach pro neue Nachricht ein Ereignis aus zwei Zeilen
und einer Leerzeile:

```
: connected

id: <id der Nachricht>
data: <Nachricht als JSON, alle sechs Felder aus 2.2>

```

- Die Ereignisse haben keine `event:`-Zeile. Im Browser kommen sie darum bei `onmessage` an.
- Die Kommentarzeile zeigt der Browser nicht an. Sobald die Verbindung steht, meldet `EventSource`
  das mit `onopen`.
- Ohne `Last-Event-ID` schickt der Server nichts Altes nach, nur Nachrichten, die ab jetzt kommen.
  Ältere Nachrichten holt die Seite mit dem Verlauf (2.5).
- Nach 30 Minuten beendet der Server die Verbindung von sich aus.

**Woran die Seite erkennt, dass die Verbindung weg ist:** `EventSource` meldet jeden Fehler als
`onerror`, ohne Statuscode. Die Seite kann die Fälle darum nicht unterscheiden und behandelt alle
gleich: Sie schliesst den Stream, zeigt Meldung D und öffnet nach 2 Sekunden einen neuen Stream.
Steht er (`onopen`), blendet sie Meldung D aus.

| Fall | Status | Wann er eintritt |
|---|---|---|
| `roomId` fehlt oder ist keine UUID | `400` | Nur bei einem Programmfehler, denn die `roomId` kommt immer aus der festen Raumliste |
| `Last-Event-ID` ist keine UUID | `400` | Kommt nicht vor, weil die Seite den Header nie schickt |
| `Last-Event-ID` ist dem Server unbekannt oder gehört zu einem anderen Raum | `409` | Kommt nicht vor, weil die Seite den Header nie schickt |
| `chat-service` nicht erreichbar | `502` oder `504` vom Gateway | Zum Beispiel während `docker compose restart chat-service` |
| Verbindung bricht ab | kein Status | Netz weg, Neustart des `chat-service` oder 30 Minuten um |

### 2.5 Verlauf (neu)

**Pfad:** `GET /api/messages?roomId=<UUID>&limit=<Zahl>` am Gateway,
`GET /messages?roomId=<UUID>&limit=<Zahl>` am `chat-service` (2.1). Ohne Body.

**Anfrage:**

| Parameter | Regel |
|---|---|
| `roomId` | UUID, Pflicht |
| `limit` | Ganze Zahl ab 1, freiwillig. Fehlt der Parameter, gilt 50. Werte über 200 kürzt der Server auf 200. `0`, negative Zahlen, Kommazahlen und Text geben `400` |

Die Seite schickt immer `limit=50`.

**Antwort bei Erfolg:** Status `200`, `Content-Type: application/json`, ein JSON-Array von
Nachrichten:

- Jede Nachricht hat alle sechs Felder aus 2.2, mit denselben Namen wie im Stream (`roomId`,
  `senderName`, `sentAt`). Die Spaltennamen der Tabelle (`room_id`, `sender_name`, `sent_at`) kommen
  im JSON nicht vor.
- Es sind die neuesten `limit` Nachrichten des Raums.
- **Die älteste steht zuerst.** Der Server sortiert, die Seite zeigt das Array in dieser Reihenfolge
  an und sortiert nicht selbst.
- Hat der Raum noch keine Nachrichten, ist das Array leer: `[]`.

Beispiel mit zwei Nachrichten (gekürzt):

```json
[
  {"id":"…","roomId":"00000000-0000-4000-8000-000000000001","senderId":"…","senderName":"Anna","content":"Erste","sentAt":"2026-12-17T20:15:03.713518Z"},
  {"id":"…","roomId":"00000000-0000-4000-8000-000000000001","senderId":"…","senderName":"Ben","content":"Zweite","sentAt":"2026-12-17T20:15:09.104226Z"}
]
```

**Wann eine Nachricht im Verlauf steht:** Der `chat-service` liest aus der Tabelle `message` in
Postgres. Dorthin schreibt der `batch-writer` in Stapeln, sobald 500 Nachrichten beisammen sind oder
200 ms vergangen sind (`BATCH_SIZE`, `BATCH_TIMEOUT_MS` in `.env.example`). Im Normalfall fehlt eine
eben gesendete Nachricht darum bis zu etwa 200 ms im Verlauf, obwohl sie im Stream schon da ist.
Sind der `batch-writer` oder Postgres ausgefallen, fehlt sie so lange, bis beide wieder laufen.

**Fehlerfälle:**

| Status | Bedeutung | Was die Seite tut |
|---|---|---|
| `400` | `roomId` fehlt oder ist keine UUID, oder `limit` ist ungültig. Bei der Seite nur ein Programmfehler | Meldung C. Der Stream bleibt offen, neue Nachrichten erscheinen weiter |
| `500` | Der `chat-service` läuft, erreicht aber Postgres nicht. `500` ist die Standardantwort von Spring, dafür braucht es keinen eigenen Code | Meldung C. Der Stream bleibt offen, neue Nachrichten erscheinen weiter |
| `502` oder `504` | Das Gateway erreicht den `chat-service` nicht | Meldung C. Der Stream ist dann auch getrennt, dazu kommt Meldung D (2.4) |
| keine Antwort oder jeder andere Status | Gateway nicht erreichbar oder unerwarteter Fehler | Meldung C |

Ist Postgres nicht erreichbar, kommt das `500` nicht sofort. Kann der `chat-service` keine Verbindung
aufbauen, wartet er höchstens 5 Sekunden. Hängt eine bestehende Verbindung, wartet er auf eine
Antwort höchstens 30 Sekunden. So lange wartet auch die Seite.

### 2.6 Seite

**Pfad:** `GET /` und jeder Pfad, der nicht mit `/api/` beginnt, am Gateway. `web-ui:80` mit
demselben Pfad (2.1).

**Antwort:** `web-ui` liefert die gebaute Seite aus: `index.html` und die Dateien, die Vite daraus
erzeugt (JavaScript und CSS). Die Seite hat keine eigenen Pfade wie `/chat`. Anmeldung und Chat sind
zwei Ansichten unter `/`.

**Fehlerfall:** Läuft `web-ui` nicht, antwortet das Gateway mit `502`. Der Browser zeigt dann die
Fehlerseite von nginx. Die Seite selbst kann nichts tun, weil sie gar nicht geladen ist.

**Was die Seite im `sessionStorage` speichert:**

| Schlüssel | Inhalt | Wann gesetzt |
|---|---|---|
| `senderId` | UUID aus `crypto.randomUUID()` | Beim ersten Laden, wenn noch keine da ist |
| `senderName` | Name aus der Anmeldung | Beim Klick auf «Anmelden» |
| `lastRoomId` | UUID des zuletzt offenen Raums | Bei jedem Raumwechsel |

Die Raumliste ist in den Entscheidungen am Anfang dieses Kapitels festgelegt und steht hier nicht
noch einmal.

### 2.7 Meldungen

Alle Texte, die die Seite anzeigt, an einer Stelle, ausser Knöpfen und Platzhaltern. Die anderen
Abschnitte nennen nur den Buchstaben.

| Meldung | Text | Wann | Wo |
|---|---|---|---|
| A | «Der Server hat die Nachricht abgelehnt. Dein Text bleibt stehen, versuche es noch einmal.» | Senden gibt `400` (2.3) | Direkt über dem Eingabefeld |
| B | «Der Chat-Dienst antwortet gerade nicht. Deine Nachricht wurde nicht gesendet. Versuche es in ein paar Sekunden noch einmal.» | Senden gibt `503`, `502`, `504`, keine Antwort oder einen anderen Fehler (2.3) | Direkt über dem Eingabefeld |
| C | «Der Verlauf konnte nicht geladen werden. Neue Nachrichten erscheinen trotzdem.» | Verlauf gibt einen Fehler (2.5) | Oben im Chatbereich |
| D | «Verbindung weg, verbinde neu …» | Stream meldet `onerror` (2.4) | Oben im Chatbereich |
| E | «Verlauf wird geladen …» | Ein Raum wurde geöffnet oder gewechselt, und der Verlauf ist noch nicht da, auch während der Wartezeit auf `onopen` und der 1 Sekunde danach (4.3, 5.2) | In der Nachrichtenliste |
| F | «Noch keine Nachrichten in diesem Raum. Schreib die erste!» | Verlauf ist leer und noch keine Nachricht über den Stream (4.3) | In der Nachrichtenliste |

A und B verschwinden beim nächsten `202`, C beim nächsten erfolgreichen Verlauf, D bei `onopen`, E
sobald der Verlauf da ist oder fehlschlägt, F mit der ersten Nachricht.

---

## 3. Änderungen am Backend und neue Dienste

### 3.1 Lese-Endpunkt im `chat-service`

**Neue Abhängigkeiten** in `chat-service/pom.xml`, dieselben wie im `batch-writer`:

| Abhängigkeit | Wofür |
|---|---|
| `spring-boot-starter-jdbc` | `JdbcTemplate` und der Verbindungs-Pool HikariCP |
| `org.postgresql:postgresql` (runtime) | Treiber, mit dem Java mit Postgres spricht |
| `org.testcontainers:postgresql` (test) | Echter Postgres-Container im Test |

**Kein JPA.** Der Endpunkt braucht genau eine Abfrage. `JdbcTemplate` zeigt sie als SQL im Code, so
wie der `batch-writer` sein `INSERT` zeigt.

**Neue und geänderte Klassen, in Worten:**

| Klasse | Was sich ändert |
|---|---|
| `MessageController` | Bekommt neben `POST /messages` eine zweite Methode für `GET /messages`. Beide gehören zum selben Pfad, darum in dieselbe Klasse. Die Methode prüft `limit` (ganze Zahl ab 1, Standard 50) und kürzt grössere Werte als 200 auf 200 |
| `MessageHistoryRepository` (neu) | Eine Methode, die die Abfrage unten ausführt und eine Liste von `ChatMessage` zurückgibt, die älteste zuerst |

Die Methode gibt `ChatMessage` zurück, denselben Record wie im Stream. Darum haben die Felder im
Verlauf automatisch dieselben JSON-Namen wie im Stream (2.2).

**Die Abfrage:**

```sql
SELECT id, room_id, sender_id, sender_name, content, sent_at
FROM message
WHERE room_id = ?
ORDER BY sent_at DESC, id DESC
LIMIT ?
```

- `ORDER BY sent_at DESC` mit `LIMIT` holt die **neuesten** Nachrichten. Das passt zum Index
  `(room_id, sent_at DESC)` aus `postgres/init.sql`.
- `id DESC` entscheidet, wenn zwei Nachrichten dasselbe `sent_at` haben. So ist die Reihenfolge immer
  gleich.
- Danach dreht `MessageHistoryRepository` die Liste um, damit die älteste zuerst steht (2.5).

**Nur lesen:** Der `chat-service` benutzt denselben Datenbankbenutzer wie der `batch-writer`, und der
darf schreiben. Damit der `chat-service` trotzdem nur lesen kann, wird seine Verbindung auf «nur
lesen» gestellt: `spring.datasource.hikari.read-only: true` und im Treiber `readOnlyMode=always`.
Postgres lehnt dann jedes `INSERT`, `UPDATE` und `DELETE` über diese Verbindung ab. Ein Test prüft
das (siehe unten).

**Einstellungen** in `chat-service/src/main/resources/application.yml`, wie im `batch-writer`, dazu
die beiden Angaben für «nur lesen» von oben:

```yaml
spring:
  datasource:
    url: jdbc:postgresql://${POSTGRES_HOST:localhost}:${POSTGRES_PORT:5432}/${POSTGRES_DB}?connectTimeout=5&socketTimeout=30&readOnlyMode=always
    username: ${POSTGRES_USER}
    password: ${POSTGRES_PASSWORD}
    hikari:
      connection-timeout: 5000
      read-only: true
```

- Datenbankname, Benutzer und Passwort haben keinen Vorgabewert, wie im `batch-writer`. Ein
  Vorgabewert wäre ein Passwort im Quelltext.
- Ist Postgres nicht erreichbar, wartet der `chat-service` höchstens 5 Sekunden auf eine neue
  Verbindung (`connection-timeout`) und höchstens 30 Sekunden auf die Antwort einer bestehenden
  (`socketTimeout`). Danach antwortet er mit `500`.

**Start ohne Postgres:** Der `chat-service` wartet beim Start nicht auf Postgres (kein `depends_on`).
HikariCP öffnet die erste Verbindung erst beim ersten Aufruf des Verlaufs. Senden und Stream laufen
darum weiter, auch wenn Postgres ausgefallen ist.

**Tests:**

- **Bestehende Tests:** Sie brauchen ab jetzt Datenbank-Einstellungen. Ohne `POSTGRES_DB`,
  `POSTGRES_USER` und `POSTGRES_PASSWORD` startet der `chat-service` im Test nicht. Darum bekommen
  alle Tests, die den ganzen Dienst starten, einen Postgres-Container mit derselben
  `postgres/init.sql` wie im Stack. Gebaut wird er an einer Stelle, wie `PostgresTestContainer` im
  `batch-writer`.
- **Neue Tests für `GET /messages`:**
  - Die älteste Nachricht steht zuerst.
  - Ohne `limit` kommen höchstens 50 Nachrichten, mit `limit=500` höchstens 200.
  - `limit=0`, `limit=-1`, `limit=abc` und eine ungültige `roomId` geben `400`.
  - Ein leerer Raum gibt `[]`.
  - Die JSON-Felder heissen wie in 2.2 (`roomId`, nicht `room_id`).
  - Ein `INSERT` über die Verbindung des `chat-service` wird abgelehnt.

**Was das für 1.1 bedeutet:** Danach hat der `chat-service` eine Verbindung zur Datenbank, aber nur
zum Lesen. Der `batch-writer` bleibt der einzige Dienst, der schreibt.

### 3.2 Gateway

**Was es ist:** Ein nginx im neuen Ordner `gateway/` mit zwei Dateien:

| Datei | Inhalt |
|---|---|
| `gateway/Dockerfile` | `FROM nginx:1.30-alpine` und eine Zeile, die `nginx.conf` als `/etc/nginx/conf.d/default.conf` ins Image kopiert. Sie ersetzt die Standard-Seite von nginx |
| `gateway/nginx.conf` | Die Weiterleitungen und Einstellungen unten |

`1.30` ist die stabile Linie von nginx (nginx.org, Stand 09.12.2026: stable 1.30.9, mainline
1.31.11). Der Tag ohne letzte Stelle bekommt Sicherheits-Updates innerhalb von 1.30 automatisch,
verhält sich aber gleich.

**Port:** nginx lauscht im Container auf Port 80. `docker-compose.yml` veröffentlicht ihn als 8080
(`"8080:80"`). Das ist der einzige veröffentlichte Port im ganzen Stack.

**Weiterleitungen** (wie in 2.1):

```nginx
server {
    listen 80;
    resolver 127.0.0.11 valid=5s;

    location = /api/stream {
        set $chat_service http://chat-service:8080;
        rewrite ^/api/(.*)$ /$1 break;
        proxy_pass $chat_service;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_read_timeout 1h;
    }

    location /api/ {
        set $chat_service http://chat-service:8080;
        rewrite ^/api/(.*)$ /$1 break;
        proxy_pass $chat_service;
    }

    location / {
        set $web_ui http://web-ui:80;
        proxy_pass $web_ui;
    }
}
```

| Einstellung | Wofür |
|---|---|
| `location = /api/stream` | Nur der Stream bekommt die Einstellungen für lange Verbindungen. `=` heisst: genau dieser Pfad. Die Query-Parameter zählen dabei nicht mit |
| `location /api/` | Senden und Verlauf. Alle anderen Pfade gehen an `web-ui` (2.1) |
| `resolver 127.0.0.11 valid=5s` und die Variablen `$chat_service`, `$web_ui` | nginx fragt den Docker-Namensdienst alle 5 Sekunden neu nach der Adresse. Nach einem Neustart hat ein Dienst vielleicht eine neue Adresse, ohne diese Zeilen würde nginx die alte weiter benutzen |
| `rewrite ^/api/(.*)$ /$1 break;` | Schneidet `/api` ab. Mit einer Variable in `proxy_pass` macht nginx das nicht mehr von selbst. Die Query-Parameter (`?roomId=…`) bleiben erhalten |
| `proxy_http_version 1.1` und `proxy_set_header Connection ""` | Lange offene Verbindung zum `chat-service`, nötig für den Stream |
| `proxy_buffering off` | nginx gibt jedes Ereignis des Streams sofort weiter, statt es zu sammeln |
| `proxy_read_timeout 1h` (nur Stream) | nginx wartet länger als die 30 Minuten, nach denen der `chat-service` den Stream beendet. Der Standard von 60 Sekunden würde einen ruhigen Stream kappen |
| kein `proxy_read_timeout` bei `/api/` | Es gilt der Standard von 60 Sekunden. Hängt der `chat-service` beim Senden oder beim Verlauf, antwortet das Gateway nach 60 Sekunden mit `504` |

### 3.3 `web-ui`

**Ordner `web-ui/`:** Quelltext der Seite (`src/`), `package.json`, `package-lock.json`, die
Einstellungen für Vite und ein `Dockerfile`. Dazu eine `.dockerignore` mit `node_modules` und `dist`,
damit lokale Ordner nicht ins Image kommen.

**Dateien in `web-ui/src/`:** Eine Aufteilung als Vorschlag. Jede Datei hat eine Aufgabe, die Tests
liegen daneben (`*.test.ts` oder `*.test.tsx`).

| Datei | Aufgabe |
|---|---|
| `main.tsx` | Startet React |
| `App.tsx` | Zeigt die Anmeldung oder den Chat (4.1, 4.2) |
| `session.ts` | Liest und schreibt `senderId`, `senderName` und `lastRoomId` im `sessionStorage` (2.6) |
| `rooms.ts` | Die feste Raumliste (Kapitel 2) |
| `api.ts` | `sendMessage` (2.3) und `fetchHistory` (2.5) |
| `roomConnection.ts` | Der Ablauf «Raum laden»: Stream öffnen und schliessen, Neuverbinden alle 2 Sekunden, Verlauf nach 1 Sekunde (2.4, 5.2) |
| `messageStore.ts` | Die Liste und das `Set` der `id`. `addMessage` ist die eine Funktion, durch die jede Nachricht muss, und meldet zurück, ob sie neu war. `rebuildMessages` baut Liste und `Set` neu auf (5.2) |
| `formatTime.ts` | Uhrzeit aus `sentAt` (4.2) |
| `smileys.ts` | `replaceSmileys` (6.1) |
| `unreadTitle.ts` | Zähler und Blinken des Titels (6.2) |
| `components/LoginScreen.tsx` | Anmeldung (4.1) |
| `components/ChatScreen.tsx` | Chat mit Raumliste und Chatbereich (4.2). Merkt sich den offenen Raum und gibt ihn dem Chatbereich als `key`, damit React beim Raumwechsel einen neuen baut |
| `components/RoomChat.tsx` | Der Chatbereich für einen Raum: öffnet den Stream, zeigt den Verlauf, die Meldungen C bis F und die Eingabe, setzt den Titel des Tabs (6.2). Hat keine eigene Testdatei, getestet wird er über `ChatScreen.test.tsx` |
| `components/RoomList.tsx` | Raumliste links |
| `components/MessageList.tsx` | Nachrichtenliste mit Scrollen |
| `components/MessageBubble.tsx` | Eine Nachricht mit Kopfzeile und Sprechblase |
| `components/MessageInput.tsx` | Eingabefeld, Zähler und Senden-Knopf |
| `components/Notice.tsx` | Zeigt eine Meldung aus 2.7 |

**`web-ui/Dockerfile` mit drei Stufen:**

| Stufe | Image | Was sie tut |
|---|---|---|
| `build` | `node:22-alpine` | `npm ci` installiert die Pakete genau nach `package-lock.json`, `npm run build` baut die Seite nach `dist/` |
| `test` | baut auf `build` auf | `npm test` führt alle Tests der Seite aus (7.9). Läuft nur mit `docker build --target test web-ui`, nicht bei `docker compose up` |
| letzte Stufe | `nginx:1.30-alpine` | Kopiert nur `dist/` nach `/usr/share/nginx/html` |

- **`npm test`** steht in `package.json` als `vitest run --reporter=verbose`. `run` macht genau einen
  Lauf und beendet sich, statt auf Änderungen zu warten, sonst bliebe der Docker-Build hängen.
  `--reporter=verbose` nennt jeden Test mit Namen.
- **Testumgebung:** Die Tests laufen in jsdom, einem nachgebauten Browser, und prüfen die Anzeige mit
  React Testing Library.
- **Ausliefern:** Das nginx-Image liefert die Dateien aus `/usr/share/nginx/html` ohne eigene
  Konfiguration auf Port 80 aus. Eine eigene `nginx.conf` braucht `web-ui` darum nicht.
- **Auf dem Rechner** braucht es nichts ausser Docker (1.2). Node und npm gibt es nur in der Stufe
  `build`, ins fertige Image kommen nur die gebauten Dateien.
- **Im Repository:** `node_modules/` und `dist/` stehen schon in `.gitignore`.
- **Warum die Tests nicht bei jedem Start laufen:** Ein fehlgeschlagener Test würde sonst den ganzen
  Start verhindern, und jeder Start würde langsamer.

### 3.4 `docker-compose.yml` und `.env.example`

**Änderungen in `docker-compose.yml`:**

| Dienst | Änderung |
|---|---|
| `chat-service` | Neue Variablen `POSTGRES_HOST: postgres`, `POSTGRES_USER`, `POSTGRES_PASSWORD` und `POSTGRES_DB`, gleich wie beim `batch-writer`. Kein `depends_on` auf `postgres` (3.1) |
| `web-ui` (neu) | `build: web-ui`, Netz `chat-net`, kein Port |
| `gateway` (neu) | `build: gateway`, Netz `chat-net`, `ports: ["8080:80"]`, `depends_on: [web-ui, chat-service]` |

- **`depends_on` beim Gateway** legt nur die Reihenfolge beim ersten Start fest. Startet ein Dienst
  später neu, findet nginx ihn über den `resolver` wieder (3.2).
- **Die Kommentare** oben und unten in der Datei sagen heute «Ausbaustufe 2» und «KEINE
  Port-Freigabe». Beide werden nachgeführt: Jetzt veröffentlicht genau ein Dienst einen Port, das
  `gateway`.

**`.env.example`:** Keine neuen Variablen. `POSTGRES_USER`, `POSTGRES_PASSWORD` und `POSTGRES_DB`
stehen schon drin, der `chat-service` benutzt dieselben wie der `batch-writer`.

### 3.5 Was unverändert bleibt

| Teil | Warum er bleibt, wie er ist |
|---|---|
| `POST /messages` und `GET /stream` im `chat-service` | Die Seite benutzt sie so, wie sie sind (2.3, 2.4) |
| RabbitMQ, Queues und Exchange | Der Weg einer Nachricht ändert sich nicht |
| `batch-writer` | Er schreibt weiter als einziger Dienst in die Datenbank |
| Tabelle `message` und `postgres/init.sql` | Die Abfrage braucht keine neue Spalte, und der Index passt schon |

Extras, die den Vertrag ändern würden, sind hier nicht eingerechnet.

---

## 4. Bildschirme

Die Seite hat zwei Bildschirme: Anmeldung und Chat. Beide liegen unter `/` (2.6). Der Titel im
Browser-Tab heisst «Gadu Chat».

### 4.1 Anmeldung

```
+----------------------------------------------------------------------+
|                                                                      |
|                              Gadu Chat                               |
|                                                                      |
|                   Dein Name:                                         |
|                   +------------------------------+                   |
|                   | Jake                         |                   |
|                   +------------------------------+                   |
|                                                                      |
|                             [ Anmelden ]                             |
|                                                                      |
+----------------------------------------------------------------------+
```

**Elemente:** ein Namensfeld und der Knopf «Anmelden». Eine Raumauswahl gibt es hier nicht, den Raum
wählt man im Chat in der Raumliste.

**Regeln für den Namen:**

| Regel | Wert |
|---|---|
| Leerzeichen am Anfang und am Ende | werden abgeschnitten, bevor der Name gilt |
| Länge | 1 bis 30 Zeichen nach dem Abschneiden, gezählt mit `length` wie in 2.3 (ein Emoji zählt als zwei). Das Feld nimmt nicht mehr als 30 Zeichen an |
| Knopf «Anmelden» | gesperrt, solange der Name nach dem Abschneiden leer ist |
| Eingabetaste | wirkt wie der Knopf, aber nur, wenn er nicht gesperrt ist |

Ein leerer Name oder einer nur aus Leerzeichen lässt sich also gar nicht abschicken. Eine
Fehlermeldung braucht es dafür nicht, der gesperrte Knopf zeigt es.

**Nach dem Anmelden:** Die Seite speichert den Namen als `senderName` im `sessionStorage` (2.6) und
zeigt den Chat. Offen ist der Raum aus `lastRoomId`, und wenn es den noch nicht gibt, der erste Raum
der Liste (Allgemein).

**Neu laden:** Steht schon ein `senderName` im `sessionStorage`, überspringt die Seite die Anmeldung
und zeigt direkt den Chat. Abmelden gibt es nicht. Wer einen anderen Namen will, öffnet ein neues
Fenster.

### 4.2 Chat

```
+--------------------+----------------------------------------------------------------------+
| Gadu Chat          |  # Allgemein                                                         |
| Jake               |                                                                      |
+--------------------+----------------------------------------------------------------------+
| [ Allgemein ]      | Meldung C oder D (nur wenn nötig)                                    |
|   Gaming           |                                                                      |
|   Musik            |  John · 14:52                                                        |
|   Arbeit           |  +-----------+                                                       |
|   Sport            |  | Im back   |                                                       |
|   Filme            |  +-----------+                                                       |
|   Random           |  Nathaniel · 14:53                                                   |
|   Coding           |  +-----------+                                                       |
|                    |  | Hey John  |                                                       |
|                    |  +-----------+                                                       |
|                    |                                            Jake · 14:53              |
|                    |                                                      +-----------+   |
|                    |                                                      | Hi John   |   |
|                    |                                                      +-----------+   |
|                    |                                                                      |
|                    | Meldung A oder B (nur wenn nötig)                                    |
|                    | +--------------------------------------------------+  +------+       |
|                    | | Schreib eine Nachricht …                         |  | ->   |       |
|                    | +--------------------------------------------------+  +------+       |
+--------------------+----------------------------------------------------------------------+
        1/6                                        5/6
```

**Raumliste (links, 1/6 der Breite):**

- Oben der Name der App und der eigene Name.
- Darunter die 8 Räume aus der festen Liste, in deren Reihenfolge. Der offene Raum ist hervorgehoben.
- Ein Klick auf einen anderen Raum wechselt den Raum, ohne die Seite neu zu laden.

**Chatbereich (rechts, 5/6 der Breite):**

- **Kopf:** `#` und der Name des offenen Raums.
- **Meldung C oder D** oben, nur wenn nötig (2.7).
- **Nachrichtenliste:** die älteste oben, die neueste unten.
- **Meldung A oder B** direkt über dem Eingabefeld, nur wenn nötig (2.7).
- **Eingabefeld und Senden-Knopf** unten.

**Eine Nachricht:**

| Teil | Wie |
|---|---|
| Kopfzeile | `senderName · Uhrzeit` in kleinerer Schrift über der Sprechblase |
| Sprechblase | Der Text der Nachricht, als reiner Text. Lange Wörter brechen innerhalb der Blase um |
| Eigene Nachricht | Rechts. Sprechblase blau (`#0a4682`), Schrift weiss (`#ffffff`). «Eigen» heisst: Die `senderId` der Nachricht ist gleich der `senderId` im `sessionStorage` |
| Fremde Nachricht | Links. Sprechblase grau (`#818589`), Schrift schwarz (`#000000`) |

Beide Farbpaare liegen über 4,5:1, dem üblichen Mindestkontrast für normalen Text: Weiss auf Blau
etwa 9,5:1, Schwarz auf Grau etwa 5,7:1.

Die Seite unterscheidet eigene und fremde Nachrichten also zweimal, durch die Position (links oder
rechts) und durch die Farbe. Man sieht es darum auch, wenn man eine der beiden Farben schlecht
erkennt.

**Uhrzeit:** aus `sentAt`, in der Ortszeit des Browsers, 24 Stunden.

| Die Nachricht ist von … | Anzeige |
|---|---|
| heute | `14:52` |
| einem früheren Tag | `16.12. 14:52` |

**Scrollen:**

- Nach dem Laden des Verlaufs springt die Liste ganz nach unten zur neuesten Nachricht.
- Kommt eine neue Nachricht und die Liste ist unten (höchstens 50 Pixel davon entfernt), scrollt sie
  mit nach unten.
- Hat die Person nach oben gescrollt, um ältere Nachrichten zu lesen, bleibt die Liste stehen. Die
  neue Nachricht steht dann unten, ohne dass die Person weggerissen wird.

**Eingabefeld und Senden:**

| Regel | Wert |
|---|---|
| Platzhalter im leeren Feld | «Schreib eine Nachricht …» |
| Senden | mit dem Knopf `->` oder mit der Eingabetaste |
| Länge | Gezählt wird der Text ohne Leerzeichen am Anfang und am Ende, wie in 2.3. Ab 1900 Zeichen zeigt ein Zähler unter dem Feld `1900 / 2000`. Über 2000 wird der Zähler rot |
| Knopf gesperrt, und die Eingabetaste sendet nicht | wenn der Text leer ist, nur aus Leerzeichen besteht, mehr als 2000 Zeichen hat oder gerade ein Senden läuft |
| Nach dem Senden | Was mit Feld und Meldungen passiert, steht in 2.3 |

Das Feld schneidet langen Text nicht ab. Wer 2500 Zeichen einfügt, sieht den roten Zähler und kann
selbst kürzen, statt dass still Text verloren geht.

### 4.3 Zustände

Die Tabelle zeigt die Zustände der Seite. Mehrere können gleichzeitig gelten, zum Beispiel
«Verbindung weg» und «Verlauf fehlgeschlagen», dann sind die Meldungen D und C zu sehen.

| Zustand | Wann | Wie die Seite aussieht | Wann er endet |
|---|---|---|---|
| Anmeldung | Kein `senderName` im `sessionStorage` | Bildschirm 4.1 | Klick auf «Anmelden» |
| Verlauf lädt | Nach dem Öffnen oder Wechseln eines Raums, bis der Verlauf da ist. Nach einer Neuverbindung nicht, dann bleibt die alte Liste stehen | In der Nachrichtenliste steht Meldung E. Eingabefeld und Senden gehen schon | Verlauf ist da (`200`) oder Fehler (Meldung C) |
| Leerer Raum | Verlauf ist da und ist `[]`, und noch keine Nachricht über den Stream | In der Nachrichtenliste steht Meldung F | Die erste Nachricht kommt |
| Verbunden | Stream steht (`onopen`), Verlauf ist da | Nur die Nachrichten, keine Meldung oben | Stream meldet `onerror` |
| Verbindung weg | Stream hat `onerror` gemeldet | Meldung D oben. Die Seite versucht alle 2 Sekunden neu (2.4), so lange, bis es klappt. Die Nachrichten bleiben stehen, Senden geht weiter | Stream steht wieder (`onopen`). Danach lädt die Seite den Raum neu (5.2). Die alte Liste bleibt stehen, bis der Verlauf da ist |
| Senden läuft | Nach dem Klick auf `->` bis zur Antwort | Knopf gesperrt, Text steht noch im Feld | Antwort da (2.3) |
| Senden fehlgeschlagen | Senden gab einen Fehler | Meldung A oder B über dem Eingabefeld, Text steht noch im Feld | Nächstes `202` |
| Verlauf fehlgeschlagen | Verlauf gab einen Fehler | Meldung C oben. Neue Nachrichten erscheinen weiter | Nächster erfolgreicher Verlauf |

---

## 5. Verhalten, Fall für Fall

Pro Szenario aus Bewertung 3: was Schritt für Schritt passiert und warum.

### 5.1 S1: Start

1. `cp .env.example .env`, dann `docker compose up -d --build`. Docker baut das `gateway` aus dem
   nginx-Image und seiner Konfigurationsdatei (3.2), `web-ui` und die Java-Dienste in ihren
   Build-Stufen (3.3).
2. Nur das `gateway` veröffentlicht einen Port, 8080 (3.4). Alle anderen Dienste sind nur im Netz
   `chat-net` erreichbar.
3. `http://localhost:8080` zeigt die Anmeldung (4.1).

**Wie der Browser den `chat-service` erreicht, obwohl der keinen Port veröffentlicht:** Der Browser
schickt alles an das Gateway. Das Gateway sitzt im Netz `chat-net` und reicht `/api/…` an den
`chat-service` weiter (2.1). Der Browser spricht also nie direkt mit dem `chat-service`.

**Warum es kein CORS braucht:** Ein Browser lässt eine Seite nur Antworten vom eigenen Ursprung lesen.
Der Ursprung besteht aus Schema, Host und Port, hier `http://localhost:8080`. Die Seite und alle
Aufrufe unter `/api/` kommen vom selben Ursprung, weil beide über das Gateway laufen. Es gibt also nur
einen Ursprung und nichts, was der Browser erlauben müsste.

### 5.2 S2: Name eingeben, Raum wählen

1. Die Person gibt einen Namen ein und klickt «Anmelden» (4.1). Der Chat öffnet den Raum aus
   `lastRoomId` oder Allgemein.
2. Die Seite lädt den Raum mit dem Ablauf «Raum laden» unten.
3. Der Verlauf erscheint, die älteste Nachricht oben, jede mit Absender und Uhrzeit (4.2). Die Seite
   sortiert nicht, der Server liefert schon in dieser Reihenfolge (2.5).

**Ablauf «Raum laden».** Die Seite benutzt ihn beim Öffnen eines Raums, beim Raumwechsel (5.4) und
nach jeder Neuverbindung (5.5):

1. Den alten Stream schliessen, falls einer offen ist.
2. Den Stream des Raums öffnen (2.4). Jede Nachricht, die ab jetzt kommt, zeigt die Seite sofort an
   und merkt sie sich zusätzlich in einer Liste «seit dem Verbinden».
3. Bei `onopen` 1 Sekunde warten, dann den Verlauf holen (2.5).
4. Ist der Verlauf da, baut die Seite die Nachrichtenliste und das `Set` der `id` (siehe unten) neu
   auf: zuerst der Verlauf, danach die Nachrichten «seit dem Verbinden», die nicht schon im Verlauf
   stehen.

**Warum zuerst der Stream und dann der Verlauf:** Holte die Seite zuerst den Verlauf und öffnete dann
den Stream, ginge eine Nachricht verloren, die genau dazwischen gesendet wird. Sie stünde nicht im
Verlauf und käme nicht über den Stream. Mit dem Stream zuerst kommt jede neue Nachricht über den
Stream.

**Warum 1 Sekunde warten:** Eine Nachricht, die kurz *vor* `onopen` gesendet wurde, kommt nicht über
den Stream. Im Verlauf steht sie erst, wenn der `batch-writer` sie geschrieben hat, im Normalfall bis
zu 200 ms nach dem Senden (2.5). Holte die Seite den Verlauf sofort, könnte die Nachricht an beiden
Stellen fehlen. Dazu kommt: Der `chat-service` schickt `: connected`, *bevor* er den Stream für den
Raum anmeldet (`StreamController`). `onopen` heisst also noch nicht, dass die Zustellung schon läuft.
Eine Nachricht in dieser kurzen Lücke steht ebenfalls nur in der Datenbank. 1 Sekunde ist mehr
als beide Lücken zusammen.

**Warum nichts doppelt erscheint:** Eine Nachricht kann sowohl im Verlauf als auch in «seit dem
Verbinden» stehen. Jede Nachricht hat eine eindeutige `id` (2.2). Die Seite merkt sich alle
angezeigten `id` in einem `Set` und zeigt eine Nachricht nur, wenn ihre `id` noch nicht darin steht.
Diese Prüfung steht an **einer einzigen Stelle** im Code, in der Funktion `addMessage` in
`src/messageStore.ts`. Durch sie muss jede Nachricht in die Liste, ob sie aus dem Stream oder aus dem
Verlauf kommt. So kann sie nirgends vergessen werden. Vergleicht die Seite stattdessen `sentAt`, würde sie Doppelte übersehen, weil `sentAt` im
Stream und im Verlauf verschieden genau ist (2.2).

**Antwort aus einem alten Raum:** Wechselt die Person den Raum, während der Verlauf noch lädt, kann
die Antwort für den alten Raum noch ankommen. Die Seite verwirft jede Antwort, deren `roomId` nicht
der offene Raum ist.

### 5.3 S3: Zwei Fenster, zwei Namen, derselbe Raum

1. Anna und Ben öffnen je ein **neues** Fenster mit `http://localhost:8080`. Jedes Fenster erzeugt
   seine eigene `senderId` (Entscheidungen am Anfang von Kapitel 2).
2. Anna sendet. Der `chat-service` antwortet `202`, Annas Eingabefeld wird leer (2.3).
3. Der `chat-service` stellt die Nachricht über den Stream an alle zu, die im Raum verbunden sind,
   also an Anna **und** Ben.
4. Beide Fenster zeigen die Nachricht. Bei Anna steht sie rechts und blau, bei Ben links und grau
   (4.2).

**Warum die eigene Nachricht auch über den Stream kommt:** So gibt es nur einen Weg in die Liste.
Zeigte die Seite die eigene Nachricht schon beim `202` an, käme sie über den Stream ein zweites Mal,
und die Reihenfolge könnte in den Fenstern verschieden sein. Die `202`-Antwort zeigt nur, dass das
Senden geklappt hat.

**Warum genau einmal:** Es gibt nur den Weg über den Stream, und die Prüfung über die `id` (5.2)
fängt den Rest ab.

**Warum nach spätestens 2 Sekunden:** Der Stream wartet nicht auf die Datenbank. Der `chat-service`
gibt die Nachricht sofort weiter, und das Gateway reicht sie sofort an den Browser.

**Warum ein Stream hinter einem Proxy hängen bleiben kann:** Ein Proxy wie nginx ist für normale
Antworten gebaut, die irgendwann fertig sind. Drei seiner Gewohnheiten passen nicht zu einem Stream:

- **Er sammelt.** nginx legt die Antwort zuerst in einen Puffer und schickt sie in grösseren Stücken
  weiter. Ein Ereignis ist nur wenige Zeilen gross, und der Stream endet nie. Der Browser sähe die
  Nachricht spät oder gar nicht.
- **Er wird ungeduldig.** Kommt 60 Sekunden lang nichts vom Server, hält nginx die Verbindung für tot
  und schliesst sie. In einem ruhigen Raum kommt aber oft minutenlang nichts.
- **Er spricht eine alte Sprache.** Ohne Einstellung spricht nginx mit dem Server HTTP/1.0. Für lange
  offene Verbindungen ist HTTP/1.1 nötig.

Dagegen stehen in 3.2 `proxy_buffering off`, `proxy_read_timeout 1h` sowie `proxy_http_version 1.1`
mit `Connection ""`, und zwar nur für den Stream.

### 5.4 S4: Raumwechsel ohne Neuladen

1. Cleo ist in Raum B. Anna sendet in Raum A. Cleo sieht nichts davon, denn ihr Stream gehört zu
   Raum B, und der `chat-service` schickt jedem Stream nur die Nachrichten seines Raums.
2. Cleo klickt in der Raumliste auf Raum A. Die Seite leert die Nachrichtenliste und das `Set` der
   `id`, merkt sich Raum A als `lastRoomId` und lädt Raum A mit dem Ablauf «Raum laden» (5.2).
3. Annas erste Nachricht kommt mit dem Verlauf. Sendet Anna noch einmal, kommt die Nachricht live.
4. Die Seite wurde nicht neu geladen, nur der Stream und die Liste sind neu.

**Warum der alte Stream zugehen muss:**

- Sonst kämen weiter Nachrichten aus Raum B an.
- Der `chat-service` hielte die Verbindung in seiner Liste.
- Chrome erlaubt bei HTTP/1.1 nur 6 offene Verbindungen pro Host und Port gleichzeitig. Das gilt für
  alle Tabs zusammen, die `localhost:8080` offen haben, denn jeder hält einen Stream. Ohne `close()`
  wären nach ein paar Wechseln alle 6 belegt, und die Seite könnte nichts mehr senden.

**Warum die Seite keine Liste pro Raum aufbewahrt:** Solange der Stream eines Raums zu ist, verpasst
die Seite dessen neue Nachrichten. Eine aufbewahrte Liste wäre beim Zurückkommen veraltet. Den
Verlauf neu zu holen, kostet nur eine kleine Abfrage.

### 5.5 S5: `docker compose restart chat-service`

1. Der `chat-service` stoppt. Die Streams von Anna und Ben brechen ab, `EventSource` meldet
   `onerror`.
2. Beide Seiten schliessen den Stream sofort, zeigen Meldung D und versuchen alle 2 Sekunden einen
   neuen Stream (2.4). Solange der `chat-service` startet, antwortet das Gateway mit `502`. Das ist
   für die Seite einfach ein weiterer Fehler.
3. Ben versucht zu senden. Solange der `chat-service` nicht läuft, bekommt er Meldung B, und der Text
   bleibt stehen. Sobald der Dienst läuft, geht das Senden (`202`).
4. Der neue Stream steht (`onopen`), Meldung D verschwindet. Die Seite lädt den Raum neu mit dem
   Ablauf «Raum laden» (5.2). Bis der Verlauf da ist, bleibt die alte Liste stehen.
5. Nachrichten, die Ben nach dem Neustart gesendet hat, aber bevor Annas Stream wieder steht, kommen
   bei Anna mit dem Verlauf aus der Datenbank. Spätere kommen live. Jede erscheint genau einmal.

**Warum die Seite nach jeder Neuverbindung den Verlauf neu holt:** Während der Stream weg war, hat
die Seite Nachrichten verpasst. Der Verlauf aus der Datenbank hat sie, auch nach einem Neustart.

**Warum keine `Last-Event-ID`:** Der Server könnte das Verpasste eigentlich selbst nachschicken,
aber nur aus seinem Replay-Puffer. Der hält nur die letzten 1000 Nachrichten, im Speicher und für
alle Räume zusammen, und ist nach einem Neustart leer. Der Server antwortete dann mit `409`, und
`EventSource` zeigt der Seite diesen Statuscode nicht einmal (2.4). Der Verlauf aus der Datenbank
funktioniert dagegen immer gleich, ob nach einem Neustart oder nach einer kurzen Störung.

**Warum die Liste neu aufgebaut wird und nicht ergänzt:** Die verpassten Nachrichten sind älter als
die, die seit dem Verbinden live gekommen sind. Würde die Seite sie unten anhängen, stimmte die
Reihenfolge nicht mehr. Neu aufbauen (Verlauf, dann «seit dem Verbinden») hält die Reihenfolge
richtig, ohne dass die Seite sortieren muss.

### 5.6 S6: Fremder Text, 2000 Zeichen, leere Nachricht

**`<img src=x onerror=alert(1)>`:** Die Nachricht steht als genau dieser Text da. Es erscheint kein
Bild und kein Alarm.

**Warum fremder Text nie als HTML in die Seite darf:** Würde die Seite den Text als HTML einsetzen,
liefe darin versteckter Code im Browser jedes Lesers (Cross-Site-Scripting). Dieser Code könnte den
`sessionStorage` lesen, also Namen und `senderId`, und Nachrichten im Namen des Lesers schicken. Weil
die Nachricht in der Datenbank steht, träfe es nicht nur die, die gerade da sind, sondern jeden, der
den Raum später öffnet und den Verlauf lädt.

**Wie:** React setzt Text, der in geschweiften Klammern steht (`<p>{message.content}</p>`), immer als
Text ein, nie als HTML. `dangerouslySetInnerHTML` kommt im Code nirgends vor. Dasselbe gilt für
`senderName`, denn auch den Namen tippt ein anderer Benutzer ein. Der Schutz liegt allein in der
Anzeige. Beim Speichern ändert niemand etwas am Text, in der Datenbank steht er genau so, wie er
gesendet wurde.

**2000 Zeichen ohne Leerzeichen:** Die Nachricht lässt sich senden (4.2: gesperrt erst über 2000).
In der Sprechblase bricht das lange Wort um, statt die Seite breiter zu machen. Dafür braucht es zwei
CSS-Angaben:

- `overflow-wrap: anywhere` an der Sprechblase: Ein Wort darf an jeder Stelle umbrechen.
- `min-width: 0` am Chatbereich: Ein Element in einem Flex-Layout wird sonst nie schmaler als sein
  längstes Wort, und das Umbrechen würde nicht greifen.

**Leere Nachricht und nur Leerzeichen:** Der Knopf ist gesperrt, und die Eingabetaste sendet nicht
(4.2). Die Seite schickt also gar keine Anfrage. Kommt trotzdem eine an, zum Beispiel per `curl`,
lehnt der Server sie mit `400` ab (2.2). Die Prüfung der Seite ist Komfort, die des Servers ist der
Schutz.

### 5.7 S7: `docker compose stop chat-service`, dann senden

1. Der `chat-service` ist gestoppt. Der Stream bricht ab, Meldung D erscheint oben, und die Seite
   versucht alle 2 Sekunden neu (5.5).
2. Die Person tippt eine Nachricht und sendet. Das Gateway findet den `chat-service` nicht und
   antwortet mit `502`.
3. Die Seite zeigt Meldung B über dem Eingabefeld. Der Text bleibt im Feld, der Knopf ist wieder frei.
4. `docker compose start chat-service`. Der Stream steht wieder, Meldung D verschwindet, die Seite
   lädt den Raum neu (5.2).
5. Die Person sendet denselben Text noch einmal. `202`: Das Feld wird leer, Meldung B verschwindet,
   und die Nachricht erscheint über den Stream.

**Warum der Text im Feld bleibt:** Nur bei `202` ist sicher, dass der Server die Nachricht hat. Bei
jedem anderen Ergebnis soll die Person denselben Text noch einmal senden können, ohne ihn neu zu
tippen.

**Warum der Knopf während des Sendens gesperrt ist:** Sonst könnte ein ungeduldiger zweiter Klick
dieselbe Nachricht zweimal senden. Der Server würde sie als zwei Nachrichten mit zwei verschiedenen
`id` annehmen.

### 5.8 S8: Quelltext und README

**Regeln aus `CLAUDE.md`, sinngemäss für TypeScript, CSS und HTML:**

1. **Sprache:** Namen im Code auf Englisch (Komponenten, Funktionen, Variablen, Dateien),
   Kommentare und Doku auf Deutsch.
2. **Kommentare:** Über jeder Komponente und jeder Funktion steht ein Kommentar, der erklärt,
   *warum* es sie gibt.
3. **Namen:** Sprechende Namen, zum Beispiel `messageList` statt `ml`. Keine Abkürzungen ausser `i`
   und `j` in Schleifen.
4. **Einfache Aufrufe:** Keine verschachtelten Aufrufe. Jedes Ergebnis steht in einer eigenen Zeile
   in einer benannten Variable.

**Ausnahmen für React:**

- `.map` zum Anzeigen einer Liste ist erlaubt, weil man in React Listen so anzeigt.
- Pfeilfunktionen sind erlaubt, weil React sie für Ereignisse wie `onClick` braucht. Jede bekommt
  einen Kommentar.
- Verboten bleiben Ketten wie `.filter().map()` und `.reduce`.

**Prüfung:** `scripts/check-code-rules.sh` wird für `web-ui/` erweitert. Es prüft:

- einen Kommentar über jeder Funktion und Komponente,
- dass keine Ketten wie `.filter(…).map(…)` und kein `.reduce` vorkommen,
- dass `dangerouslySetInnerHTML` nirgends vorkommt (5.6),
- dass weder `.env` noch `node_modules` im Repository liegen.

**README:**

- sagt, wie man startet (`cp .env.example .env`, `docker compose up -d --build`,
  `http://localhost:8080`),
- sagt, wie man die Tests der Seite startet (`docker build --target test web-ui`),
- führt in der Tabelle «Stand» `gateway` und `web-ui` als vorhanden.

---

## 6. Extras

Gebaut werden **Smileys** und **blinkender Tab**. Beide ändern den Vertrag aus Kapitel 2 nicht, sie
passieren nur in der Seite. Alle anderen Extras aus Bewertung 3 werden nicht gebaut (6.3).

Für beide gilt:

- Sie dürfen keines der Szenarien S1 bis S8 stören.
- Sie funktionieren in jedem Fenster für sich, weil jedes Fenster seine eigene Seite ist.
- Am Backend, an RabbitMQ und an der Datenbank ändern sie nichts.

### 6.1 Smileys

**Was passiert:** Drei Zeichenfolgen im Text einer Nachricht zeigt die Seite als Emoji an:

| Getippt | Angezeigt |
|---|---|
| `:)` | 🙂 |
| `:D` | 😀 |
| `(y)` | 👍 |

**Wie:**

- Die Seite ersetzt erst bei der Anzeige, gespeichert wird der Text unverändert. In der Datenbank
  steht weiter `:)`, und die 2000 Zeichen (2.3) zählen den getippten Text.
- Eine Funktion `replaceSmileys` teilt den Text an den Leerzeichen in Wörter und ersetzt nur Wörter,
  die genau `:)`, `:D` oder `(y)` sind. Danach fügt sie die Wörter mit Leerzeichen wieder zusammen. So
  wird aus `Pfad:D` oder `a:)b` nichts.
- Ein Emoji ist ein ganz normales Zeichen. Das Ergebnis ist darum weiter reiner Text und wird wie in
  5.6 als Text angezeigt. Es entsteht kein HTML, und der Schutz aus S6 bleibt ganz.
- Ersetzt wird nur in `content`, nicht im Namen.

**Vertrag:** unverändert.

**Warum es keinen Fall stört:** S6 bleibt Text, weil kein HTML entsteht. S3 ändert sich nicht, weil
die Nachricht dieselbe bleibt, nur ihre Anzeige ist anders.

### 6.2 Blinkender Tab

**Was passiert:** Liegt der Tab im Hintergrund und kommen neue fremde Nachrichten im offenen Raum an,
wechselt der Titel des Tabs jede Sekunde zwischen `(3) Gadu Chat` und `Gadu Chat`. Die Zahl ist die
Anzahl dieser Nachrichten. Holt die Person den Tab nach vorn, steht wieder nur `Gadu Chat`.

**Wie:**

- **Im Hintergrund** heisst: `document.hidden` ist `true`. Das meldet der Browser mit dem Ereignis
  `visibilitychange`.
- **Wo gezählt wird:** beim Empfang des Streams (`onmessage`), und nur dort. Die gemeinsame Funktion
  `addMessage` (5.2) meldet zurück, ob die Nachricht neu war, also ob ihre `id` noch nicht im `Set`
  stand. Der Empfang zählt nur dann, und nur wenn die `senderId` nicht
  die eigene ist.
- **Nicht gezählt** werden eigene Nachrichten, der Verlauf und der Neuaufbau der Liste nach einer
  Neuverbindung (5.2, Schritt 4). Verlauf und Neuaufbau laufen nicht über `onmessage`. Eine Nachricht,
  die schon beim Empfang gezählt wurde, zählt darum beim Neuaufbau nicht ein zweites Mal.
- **Wird der Tab sichtbar:** Zähler auf 0, Wechsel stoppen, Titel `Gadu Chat`.

**Vertrag:** unverändert.

**Warum es keinen Fall stört:** Das Extra ändert nur den Titel des Tabs, nichts in der
Nachrichtenliste, im Eingabefeld oder im Stream. Selbst wenn der Titel während S3 bis S7 blinkt,
bleibt alles, was die Szenarien prüfen, gleich.

### 6.3 Was nicht gebaut wird

| Extra | Warum nicht |
|---|---|
| Status (online, abwesend) | Ändert den Vertrag: ein neuer Aufruf zum Melden des Status und ein neues Ereignis im Stream. Das wäre eine zweite grosse Änderung am Backend, und Bewertung 3 erlaubt am Backend nur, was die Oberfläche braucht (1.4). Der Status läge ausserdem nur im Speicher des `chat-service` und wäre nach jedem Neustart weg |
| «schreibt gerade …» | Ändert den Vertrag wie Status: ein neuer Aufruf und ein neues Ereignis im Stream |
| Anstupsen | Ein neuer Nachrichtentyp. Der ginge den ganzen Weg: `chat-service`, Exchange, `batch-writer` und Datenbank müssten ihn kennen |
| Ton | Kein Szenario braucht einen Ton |
| Eigene Schrift | Die anderen sollen die gewählte Schrift und Farbe sehen. Sie müssten darum mit jeder Nachricht mitreisen, als neues Feld durch `chat-service`, Exchange, `batch-writer` und Datenbank. Dazu müsste die Seite sicherstellen, dass über dieses Feld kein fremdes CSS in die Seite kommt |
| Eigene Idee | Keine |

---

## 7. Abnahmekriterien

Jedes Szenario hat Handgriffe, die eine Mitschülerin nachmachen kann, und eine Erwartung, die man
messen oder zählen kann. «Raum Allgemein» hat die UUID `00000000-0000-4000-8000-000000000001`,
«Raum Gaming» die UUID `00000000-0000-4000-8000-000000000002`. Alle Szenarien laufen nacheinander
auf demselben Stack, beginnend mit S1. Sie setzen eine leere Datenbank voraus. Wer sie ein zweites
Mal durchgeht, löscht vorher den Stack samt Daten mit `docker compose down -v`.

### 7.1 S1: Frischer Klon, Stack startet, nur das Gateway ist offen

| Handgriff | Erwartung |
|---|---|
| Frischer Klon, `cp .env.example .env`, `docker compose up -d --build` | Der Befehl endet ohne Fehler |
| `docker compose ps` | Alle Dienste laufen, `postgres` und `rabbitmq` sind «healthy» |
| `docker compose ps --format '{{.Name}} {{.Ports}}' \| grep -- '->'` | **Genau eine Zeile**, beim `gateway`, mit `0.0.0.0:8080->80/tcp` |
| `http://localhost:8080` im Browser öffnen | Die Anmeldung erscheint (4.1) |

### 7.2 S2: Name eingeben, Raum wählen, Verlauf

| Handgriff | Erwartung |
|---|---|
| Drei Nachrichten mit `curl` senden, mit dem Inhalt «Erste», «Zweite», «Dritte»: `curl -s -X POST http://localhost:8080/api/messages -H 'Content-Type: application/json' -d '{"roomId":"00000000-0000-4000-8000-000000000001","senderId":"test","senderName":"Anna","content":"Erste"}'` | Jeder Aufruf gibt `{"id":…,"sentAt":…}` zurück |
| 1 Sekunde warten, dann `curl -s 'http://localhost:8080/api/messages?roomId=00000000-0000-4000-8000-000000000001&limit=50'` | Ein JSON-Array, in dem «Erste», «Zweite», «Dritte» in dieser Reihenfolge stehen, `sentAt` aufsteigend |
| Im Browser einen Namen eingeben, «Anmelden» klicken | Der Raum Allgemein ist offen |
| Die Nachrichtenliste ansehen | «Erste», «Zweite», «Dritte» von oben nach unten, jede mit «Anna» und einer Uhrzeit, alle links und grau (fremd) |
| In der Raumliste auf Gaming klicken | Meldung F, weil Gaming noch leer ist |

### 7.3 S3: Zwei Fenster, zwei Namen, derselbe Raum

| Handgriff | Erwartung |
|---|---|
| Zwei Fenster **neu öffnen**, beide mit `http://localhost:8080`. Nicht «Tab duplizieren», denn das kopiert die `senderId` (Kapitel 2). Namen «Anna» und «Ben», beide im Raum Allgemein | Beide Fenster zeigen denselben Verlauf |
| In jedem Fenster drei Nachrichten senden (A1 bis A3, B1 bis B3). Mit der Stoppuhr die Zeit vom Klick auf `->` bis zur Anzeige im anderen Fenster messen | Jede Nachricht erscheint im anderen Fenster **nach höchstens 2 Sekunden**, ohne Neuladen |
| In jedem Fenster die sechs neuen Nachrichten zählen | Jede der sechs steht **genau einmal** da |
| Eigene und fremde vergleichen | In Annas Fenster stehen A1 bis A3 rechts und blau, B1 bis B3 links und grau. In Bens Fenster umgekehrt |

### 7.4 S4: Raumwechsel ohne Neuladen

| Handgriff | Erwartung |
|---|---|
| Anna und Ben im Raum Allgemein. Ein drittes Fenster neu öffnen, Name «Cleo», Raum Gaming. In Cleos Fenster die Entwicklerwerkzeuge öffnen, Tab «Netzwerk» | Ein offener Stream mit `roomId=…000000000002` |
| Anna sendet «Wechsel 1» | Cleos Fenster zeigt **nichts** von «Wechsel 1» |
| Cleo klickt in der Raumliste auf Allgemein | Im Tab «Netzwerk»: Der Stream mit `…000000000002` ist beendet, ein neuer Stream mit `…000000000001` ist offen. Es gibt keine neue Anfrage für die Seite selbst (`localhost` vom Typ «document»), die Seite wurde also nicht neu geladen |
| Cleos Nachrichtenliste ansehen | «Wechsel 1» steht im Verlauf |
| Anna sendet «Wechsel 2» | «Wechsel 2» erscheint bei Cleo nach höchstens 2 Sekunden |

### 7.5 S5: `docker compose restart chat-service`

| Handgriff | Erwartung |
|---|---|
| Anna und Ben im Raum Allgemein. Ben sendet «Vor dem Neustart» | Anna sieht die Nachricht |
| `docker compose restart chat-service`, die Stoppuhr starten | In Annas Fenster erscheint Meldung D |
| Ben sendet «Nach dem Neustart 1», sobald das Senden wieder klappt (keine Meldung B), danach «Nach dem Neustart 2» | Bei Ben wird das Feld nach dem Senden leer |
| Annas Fenster beobachten | Meldung D ist **spätestens 30 Sekunden** nach dem Befehl weg |
| Annas Nachrichtenliste zählen | «Vor dem Neustart», «Nach dem Neustart 1», «Nach dem Neustart 2» stehen in dieser Reihenfolge, **jede genau einmal** |

**Zusatz, ruhiger Stream:** Prüft, dass das Gateway einen Stream ohne Nachrichten nicht kappt (3.2).

| Handgriff | Erwartung |
|---|---|
| `time curl -sN --max-time 90 'http://localhost:8080/api/stream?roomId=00000000-0000-4000-8000-000000000008'; echo "Exit: $?"` (Raum Coding, in dem niemand schreibt) | Der Aufruf läuft die vollen 90 Sekunden und endet mit `Exit: 28` (Zeitlimit von `curl`). Endet er früher, hat das Gateway die Verbindung gekappt |

### 7.6 S6: Fremder Text, 2000 Zeichen, leere Nachricht

| Handgriff | Erwartung |
|---|---|
| Anna sendet `<img src=x onerror=alert(1)>` | In Bens Fenster steht genau dieser Text. Kein Bild, kein Alarm-Dialog |
| In Bens Fenster in der Konsole: `document.querySelectorAll('img').length` | `0`. Die Seite selbst benutzt kein `<img>`, auch der Name der App oben links ist Text (4.2). Jedes `img` käme also aus einer Nachricht |
| Ein neues Fenster, Name `<b>Dora</b>`, eine Nachricht senden | Bei Anna steht der Name als `<b>Dora</b>`, nicht fett |
| `python3 -c "print('a' * 2000)"` ausführen, das Ergebnis in Annas Eingabefeld einfügen und senden | Der Knopf ist frei, die Nachricht geht durch und erscheint bei Ben. Das lange Wort bricht in der Sprechblase um |
| In Bens Fenster in der Konsole: `document.documentElement.scrollWidth <= document.documentElement.clientWidth` | `true` (keine seitliche Überbreite) |
| `python3 -c "print('a' * 2001)"` ausführen und das Ergebnis in Annas Feld einfügen | Der Zähler zeigt `2001 / 2000` in Rot, der Knopf ist gesperrt |
| Ein leeres Feld, dann ein Feld mit nur Leerzeichen: Knopf und Eingabetaste versuchen. Dabei den Tab «Netzwerk» offen haben | Der Knopf ist gesperrt, und es erscheint **kein** `POST` |
| `curl -s -o /dev/null -w '%{http_code}' -X POST http://localhost:8080/api/messages -H 'Content-Type: application/json' -d '{"roomId":"00000000-0000-4000-8000-000000000001","senderId":"t","senderName":"T","content":"   "}'` | `400` |

### 7.7 S7: `docker compose stop chat-service`, dann senden

| Handgriff | Erwartung |
|---|---|
| `docker compose stop chat-service` | In Annas Fenster erscheint Meldung D |
| Anna tippt «Test S7» und sendet | Direkt über dem Eingabefeld steht Meldung B. Im Feld steht weiter «Test S7», der Knopf ist wieder frei |
| `docker compose start chat-service`, warten, bis `docker compose ps` ihn als laufend zeigt und Meldung D weg ist | Meldung B steht noch da |
| Anna sendet noch einmal | Das Feld wird leer, Meldung B verschwindet, «Test S7» erscheint in der Liste, genau einmal |

### 7.8 S8: Quelltext und README

| Handgriff | Erwartung |
|---|---|
| `scripts/check-code-rules.sh web-ui` | Jede Prüfung meldet `PASS`, das Skript endet mit Exit-Code `0` |
| `git ls-files \| grep -E '(^\|/)\.env$\|node_modules'` | Keine Ausgabe |
| Das README in einem frischen Klon Schritt für Schritt durchgehen | Starten, Seite öffnen und die Tests der Seite starten klappen genau wie beschrieben. Die Tabelle «Stand» führt `gateway` und `web-ui` als vorhanden |

### 7.9 Tests

**Tests der Seite** laufen mit Vitest in der Stufe `test` des Dockerfiles (3.3). Ein Befehl startet
alle in einem Lauf:

```
docker build --target test --progress=plain web-ui
```

**Erwartung:** Der Befehl endet mit Exit-Code `0`. Die Ausgabe nennt jeden Test mit Namen und einem
Häkchen. Am Ende steht eine Zeile wie `Tests  157 passed (157)`, und das Wort `failed` kommt nicht
vor. Darunter sind die beiden Tests, die Bewertung 3 verlangt:

| Test | Was er prüft |
|---|---|
| **`shows foreign text as plain text`** (S6) | Eine Nachricht mit `content` und `senderName` gleich `<img src=x onerror=alert(1)>` wird angezeigt. Der Text steht wörtlich da, und es gibt kein `img`-Element |
| **`shows no message twice after reconnecting`** (S5) | Die Liste hat schon Nachrichten. Nach einer Neuverbindung kommen Nachrichten «seit dem Verbinden» und ein Verlauf, die sich mit der Liste und untereinander überschneiden. Danach steht jede `id` genau einmal da, in der Reihenfolge Verlauf, dann «seit dem Verbinden» (5.2) |

Weitere Tests der Seite:

- Der Knopf ist gesperrt bei leerem Text, bei nur Leerzeichen und bei mehr als 2000 Zeichen, bei
  genau 2000 Zeichen ist er frei (4.2).
- Die Uhrzeit zeigt `14:52` für heute und `16.12. 14:52` für einen früheren Tag (4.2).
- Eine Antwort des Verlaufs für einen anderen Raum wird verworfen (5.2).
- `replaceSmileys`: `Hallo :)` wird `Hallo 🙂`, `Pfad:D` und `a:)b` bleiben gleich (6.1).
- Der Zähler des blinkenden Tabs zählt fremde Nachrichten aus dem Stream, aber keine eigenen, keinen
  Verlauf und keinen Neuaufbau (6.2).

**Tests des `chat-service`** (3.1) laufen wie bisher mit `mvn clean test`, zusammen mit allen anderen
Java-Tests. Dafür braucht es Java 21 und Docker auf dem Rechner der Entwicklerin. Zum Starten und
Benutzen des Chats braucht es beides nicht.

### 7.10 Extras

**Smileys (6.1):**

| Handgriff | Erwartung |
|---|---|
| Anna sendet `Hallo :) :D (y)` | Ben sieht `Hallo 🙂 😀 👍` |
| `docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT content FROM message ORDER BY sent_at DESC LIMIT 1"'` | `Hallo :) :D (y)`, unverändert |
| Anna sendet `Pfad:D` | Ben sieht `Pfad:D`, ohne Emoji |

**Blinkender Tab (6.2):**

| Handgriff | Erwartung |
|---|---|
| Anna wechselt in ihrem Fenster in einen anderen Tab. Ben sendet zwei Nachrichten | Annas Tab wechselt im Titel zwischen `(2) Gadu Chat` und `Gadu Chat` |
| Anna holt den Tab wieder nach vorn | Der Titel ist `Gadu Chat` und wechselt nicht mehr |

### 7.11 Ergebnis

Gemessen am 18.12.2026 auf dem Stand `d8de679`, in einem frischen Klon (`git clone`, `cp .env.example .env`,
`docker compose up -d --build`) auf leerem Datenträger. Wer was gemacht hat, steht in der Bemerkung: «Jakub» heisst
von Hand im Browser, «Claude» heisst im Browser-Fenster der App und mit Befehlen, die in diesem Lauf gemessen wurden.

| Prüfung | Datum | Commit | Ergebnis | Bemerkung |
|---|---|---|---|---|
| S1 | 18.12.2026 | `d8de679` | bestanden | Claude. `docker compose up -d --build` Exit 0 (8 s mit Zwischenspeicher, kalter Neubau ohne Zwischenspeicher Exit 0 in 19 s). `postgres` und `rabbitmq` sind `healthy`, alle sechs Dienste laufen. `docker compose ps --format … \| grep -- '->'` gibt genau eine Zeile: `gateway`, `0.0.0.0:8080->80/tcp`. Startseite `200`, Titel «Gadu Chat» |
| S2 | 18.12.2026 | `d8de679` | bestanden | `curl` (Claude): drei `POST` geben `id` und `sentAt` zurück, der Verlauf liefert «Erste», «Zweite», «Dritte» mit aufsteigendem `sentAt`, Gaming gibt `[]`. Browser (Jakub): Verlauf wie erwartet. Meldung F in Gaming hat Claude im Browser-Fenster gesehen |
| S3 | 18.12.2026 | `d8de679` | bestanden | Jakub, zwei Fenster, Screenshot dazu: jede der sechs Nachrichten genau einmal, eigene rechts blau, fremde links grau. Zeit bis zur Anzeige im anderen Fenster: «Millisekunden», **nicht** mit der Stoppuhr gemessen. In der Datenbank steht jede Nachricht genau einmal |
| S4 | 18.12.2026 | `d8de679` | bestanden | Claude, drei Tabs im Browser-Fenster der App. Cleo in Gaming: Stream `…0002` offen, «Wechsel 1» von Anna erscheint dort nicht. Nach dem Wechsel auf Allgemein: Stream `…0002` abgebrochen, Stream `…0001` neu, ein Marker in der Seite blieb erhalten und es gab nur einen Navigationseintrag, die Seite wurde also nicht neu geladen. «Wechsel 1» stand im Verlauf, «Wechsel 2» erschien **6 ms** nach dem Klick (eine Messung, `Date.now()` in beiden Tabs). Jakub hatte S4 vorher auf dem alten Stack getestet |
| S5 | 18.12.2026 | `d8de679` | bestanden | Claude, zwei Tabs. Meldung D erschien 3,1 s nach `docker compose restart chat-service` und verschwand **5,1 s** nach dem Befehl (Soll höchstens 30 s). «Nach dem Neustart 1» ging 1,5 s nach dem Befehl noch durch den alten Prozess, «Nach dem Neustart 2» nach drei Fehlversuchen mit Meldung B 6 s nach dem Befehl. In Annas Liste und in der Datenbank steht jede der drei Nachrichten genau einmal, in der richtigen Reihenfolge. Ruhiger Stream auf Raum Coding: 90 s, `Exit: 28`, das Gateway kappt nicht |
| S6 | 18.12.2026 | `d8de679` | bestanden | Claude im Browser-Fenster: `<img src=x onerror=alert(1)>` steht bei Ben als Text, `document.querySelectorAll('img').length` ist `0`. 2000 Zeichen: Knopf frei, Zähler `2000 / 2000`, Nachricht kommt an, `scrollWidth` gleich `clientWidth` (1024). 2001 Zeichen: Zähler `2001 / 2000` in `rgb(176, 0, 32)`, Knopf gesperrt. Leeres Feld und nur Leerzeichen: Knopf gesperrt, **0** `POST`, bestätigt im Netzwerkprotokoll (nur die 4 erwarteten). `curl` mit Leerzeichen: `400`. Der Name `<b>dora</b>`: Jakub hat ihn geprüft, ich nicht. In der Datenbank steht er als Text |
| S7 | 18.12.2026 | `d8de679` | bestanden | Claude. Meldung D 3,1 s nach `docker compose stop chat-service`. «Test S7» senden: Meldung B, im Feld steht weiter «Test S7», Knopf frei, nicht in der Liste. Nach `docker compose start chat-service` verschwand D nach 1,8 s, Meldung B stand noch da. Zweites Senden: Feld leer, B weg, «Test S7» genau einmal in der Liste und in der Datenbank |
| S8 | 18.12.2026 | `d8de679` | bestanden | `scripts/check-code-rules.sh web-ui`: sechs `PASS` (38 Dateien), Exit 0. `chat-service` und `batch-writer` ebenfalls bestanden. `git ls-files \| grep -E '(^\|/)\.env$\|node_modules'`: keine Ausgabe. README im frischen Klon: `cp`, `docker compose up`, Test der Seite (ohne Zwischenspeicher) und `mvn clean test` liefen wie beschrieben. Die Tabelle «Stand» führt `gateway` und `web-ui` als vorhanden |
| Tests der Seite | 18.12.2026 | `d8de679` | bestanden | `docker build --no-cache --target test --progress=plain web-ui`: Exit 0, 17 Dateien, **157 Tests**, kein Test rot. Beide Pflichttests sind dabei: `shows foreign text as plain text` (S6) und `shows no message twice after reconnecting` (S5) |
| Tests des `chat-service` | 18.12.2026 | `d8de679` | bestanden | `mvn clean test` im Wurzelverzeichnis: Exit 0, `chat-service` **70 Tests**, `batch-writer` 46 Tests, keine Fehler. Gesamtdauer 221 s für beide Dienste, die Testklassen des `chat-service` zusammen 116,6 s (längste: `TwoInstancesIntegrationTest` 67,5 s). Ein Vergleich ohne den zusätzlichen Postgres-Container wurde **nicht** gemessen |
| Smileys | 18.12.2026 | `d8de679` | bestanden | Claude: `Hallo :) :D (y)` zeigt Ben als `Hallo 🙂 😀 👍`, `Pfad:D` bleibt gleich. In der Datenbank steht `Hallo :) :D (y)` unverändert |
| Blinkender Tab | 18.12.2026 | `ce4da1b` | bestanden (alter Stack) | Jakub im echten Tab, mit zwei Fenstern. Dabei war der Stack der vor dem Löschen. Der Seitencode ist seither unverändert (nur das README). Auf dem frischen Stack **nicht** neu gemessen. Claude konnte das Verstecken nur simulieren (Schritt 19) |

---

## 8. Entscheidungen und Grenzen

### 8.1 Entscheidungen und verworfene Alternativen

| Frage | Gewählt | Verworfen | Warum |
|---|---|---|---|
| Womit wird die Seite gebaut? | React, TypeScript und Vite (1.3) | Schlichtes JavaScript ohne Build | Die Seite zerfällt in Bausteine, die man einzeln erklären kann. Den Build-Schritt übernimmt Docker, der Rechner braucht nichts |
| Wer liest den Verlauf? | Der `chat-service` aus Postgres (Kapitel 2) | Der Replay-Puffer des `chat-service`. Ein eigener Dienst nur zum Lesen | Der Puffer hält nur 1000 Nachrichten für alle Räume und ist nach jedem Neustart leer. Ein eigener Dienst wäre ein weiterer Container für eine einzige Abfrage |
| Wer liefert die Seite aus? | Ein eigener Dienst `web-ui` mit nginx (3.3) | Das Gateway baut und liefert die Seite selbst | So bleibt das Gateway eine reine Konfigurationsdatei, und Node gibt es nur in der Build-Stufe von `web-ui` |
| Wie kommt der Browser an den `chat-service`? | Ein Gateway mit dem Präfix `/api` (2.1, 3.2) | Den `chat-service` direkt mit einem eigenen Port veröffentlichen | Nur ein Dienst darf einen Port veröffentlichen (`CLAUDE.md`). Mit einem Ursprung braucht es auch kein CORS (5.1) |
| Woraus besteht das Gateway? | nginx mit einer Konfigurationsdatei (3.2) | Ein `web-gateway` in Spring Boot, wie in `PLANUNG.md` geplant | Für SSE muss das Gateway nur weiterleiten. Dafür braucht es keinen eigenen Code |
| Wie kommen neue Nachrichten in den Browser? | Server-Sent Events, der bestehende Stream (2.4) | WebSocket | Den Stream gibt es schon. Gesendet wird über `POST`, die Seite braucht also nur einen Weg vom Server zum Browser |
| Woher kommt die `senderId`? | Die Seite erzeugt sie und speichert sie im `sessionStorage` (Kapitel 2) | `localStorage`. Der Server vergibt sie | Im `localStorage` hätten zwei Fenster im selben Browser dieselbe `senderId`, und S3 liesse sich nicht prüfen. Ohne Login hat der Server nichts, woran er jemanden erkennt |
| Wie wählt man den Raum? | Feste Liste mit 8 Räumen, im Chat (Kapitel 2, 4.2) | Raum frei eintippen. Raumauswahl schon bei der Anmeldung | Frei eintippen würde Räume anlegen, und das schliesst Bewertung 3 aus. Eine zweite Auswahl bei der Anmeldung wäre doppelt |
| Wann erscheint die eigene Nachricht? | Erst wenn sie über den Stream kommt (5.3) | Sofort beim `202` | Ein einziger Weg in die Liste, darum in allen Fenstern dieselbe Reihenfolge und nichts doppelt |
| Wie holt die Seite Verpasstes nach? | Verlauf neu holen und die Liste neu aufbauen (5.2, 5.5) | `Last-Event-ID` | Nach einem Neustart hilft der Replay-Puffer nicht, er ist dann leer (5.5) |
| Wann holt die Seite den Verlauf? | Zuerst den Stream öffnen, 1 Sekunde nach `onopen` den Verlauf (5.2) | Zuerst den Verlauf. Den Verlauf sofort bei `onopen` | Nachrichten, die in die Lücke fallen, kämen sonst weder über den Stream noch über den Verlauf |
| Wo wird die Länge geprüft? | Nur in der Seite (2.3) | Zusätzlich im Server mit `@Size` | Bewertung 3 erlaubt am Backend nur, was die Oberfläche braucht. S6 verlangt nur, dass 2000 Zeichen durchgehen |
| Was antwortet der Verlauf, wenn Postgres fehlt? | `500`, die Standardantwort von Spring (2.5) | `503` mit eigenem Code | Die Seite zeigt bei jedem Fehler im Verlauf dieselbe Meldung C, ein eigener Code brächte ihr nichts |
| Wie lange wartet das Gateway? | 1 Stunde nur beim Stream, sonst 60 Sekunden (3.2) | 1 Stunde für alles unter `/api/` | Sonst bliebe der Senden-Knopf bei einem hängenden `chat-service` bis zu einer Stunde gesperrt |
| Welche Extras? | Smileys und blinkender Tab (Kapitel 6) | Status, «schreibt gerade …» und die anderen (6.3) | Beide gebauten Extras ändern den Vertrag nicht. Alle anderen bräuchten Änderungen am Backend |

**Abweichungen von `PLANUNG.md`:**

- **Gateway:** In `PLANUNG.md` ist es ein `web-gateway` in Spring Boot mit WebSocket. Jetzt ist es ein
  nginx mit dem Namen `gateway`, weil der Stream schon SSE ist (siehe Tabelle). Die Tabelle «Stand» im
  README hiess zuerst noch `web-gateway` und heisst seit Schritt 20 `gateway`.
- **Reihenfolge:** In `PLANUNG.md` kommt der Login (Schritt 2) vor der Oberfläche. Jetzt kommt die
  Oberfläche zuerst, ohne Login, weil Bewertung 3 nur einen eingetippten Namen verlangt.

### 8.2 Grenzen und offene Punkte

**Was die Oberfläche bewusst nicht kann:**

| Grenze | Warum das in Ordnung ist |
|---|---|
| Kein Login. Wer will, kann jeden Namen und jede `senderId` angeben, auch die eines anderen | Bewertung 3 schliesst Login aus. Keycloak kommt später (1.4) |
| «Tab duplizieren» kopiert die `senderId`. Eigene und fremde Nachrichten sind dann nicht zu unterscheiden | Für zwei Absender öffnet man ein neues Fenster, so steht es in S3 (7.3) |
| Wer einen Tab schliesst und neu öffnet, bekommt eine neue `senderId`. Seine alten Nachrichten erscheinen dann als fremd | Ohne Login gibt es nichts, woran die Seite eine Person wiedererkennt |
| Nur die letzten 50 Nachrichten eines Raums, ältere lassen sich nicht nachladen. Nach einer langen Unterbrechung mit mehr als 50 verpassten Nachrichten fehlen die ältesten | Kein Szenario verlangt mehr. Nachladen bräuchte einen weiteren Parameter im Vertrag |
| Sind `batch-writer` oder Postgres ausgefallen, fehlen neue Nachrichten im Verlauf, bis beide wieder laufen. Live kommen sie trotzdem | Der Verlauf kommt aus der Datenbank. Live-Zustellung und Speichern sind getrennte Wege |
| Jeder Raumwechsel wartet mindestens 1 Sekunde auf den Verlauf | Der Preis dafür, dass keine Nachricht verloren geht (5.2) |
| Wird die Seite geöffnet, während der `chat-service` gestoppt ist, zeigen Meldung E und D, bis er läuft | Ohne `chat-service` gibt es weder Stream noch Verlauf. Die Seite versucht es weiter |
| Ist Postgres nicht erreichbar, wartet die Seite bis zu 5 Sekunden, bei einer hängenden Verbindung bis zu 30 Sekunden auf den Verlauf | Einstellungen wie im `batch-writer` (3.1) |
| Hängt der `chat-service`, bleibt der Senden-Knopf bis zu 60 Sekunden gesperrt | Danach antwortet das Gateway mit `504`, und Meldung B erscheint (3.2) |
| Der Server prüft keine Länge, weder bei der Nachricht (2000 Zeichen) noch beim Namen (30 Zeichen). Wer ohne die Seite sendet, zum Beispiel mit `curl`, kann längere Texte schicken | Siehe 8.1, Länge |
| `crypto.randomUUID()` gibt es nur über `localhost` oder HTTPS. Über die IP des Rechners funktioniert die Seite nicht | Bewertung 3 prüft über `http://localhost:8080` |
| Chrome erlaubt bei HTTP/1.1 6 Verbindungen pro Host und Port. Ab 6 offenen Tabs mit `localhost:8080` belegen die Streams alle, und Senden hängt | Für den Test reichen drei Fenster (S4) |
| Liegt ein Tab lange im Hintergrund, drosselt Chrome seine Zeitgeber, und der Titel blinkt langsamer | Gezählt wird trotzdem richtig, nur das Blinken ist langsamer |
| Smileys mit einem Satzzeichen daneben, zum Beispiel `(:)` oder `Super :)!`, werden nicht ersetzt | Ersetzt werden nur ganze Wörter (6.1). Dafür wird nie etwas mitten in einem Wort ersetzt |
| Feste Raumliste: Räume lassen sich nicht anlegen oder löschen | Bewertung 3 schliesst es aus |

**Gemessen am 18.12.2026** (Stand `d8de679`, frischer Klon, zugehörige Zeilen in 7.11):

- **`502` bei gestopptem `chat-service` (2.3):** bestanden. Drei `POST /api/messages`, ein `GET /api/messages` und ein
  `GET /api/stream` über das Gateway antworteten alle mit `502`, in 3 bis 4 ms. Die Seite selbst (`/`) blieb `200`.
  Nach `docker compose start chat-service` war der Verlauf nach etwa 2 s wieder `200`.
- **Start ohne Postgres (3.1):** bestanden. Mit gestopptem `postgres` startete der `chat-service` neu und lief.
  Der Stream antwortete `200`, ein `POST` ergab `202` in 0,06 s, und die Nachricht kam live im Stream an. Als
  `postgres` wieder lief, schrieb der `batch-writer` beide Nachrichten in die Datenbank, und der Verlauf war nach etwa
  2 s ohne Neustart des `chat-service` wieder `200`.
- **`INSERT` verhindert (3.1):** nur durch Tests belegt, nicht von Hand am laufenden Stack gemessen.
  `ReadOnlyConnectionIntegrationTest` (2 Tests) ist grün.
- **Wartezeit bei ausgefallenem Postgres (2.5):** ohne Verbindung (Container gestoppt) antwortete der Verlauf in
  drei Messungen mit `500` nach 1,85 s, 1,99 s und 1,99 s, also unter den erlaubten 5 s. Die **hängende** Verbindung (bis
  zu 30 s) wurde **nicht** gemessen.
- **Gateway nach einem Neustart des `chat-service` (3.2):** bestanden. Nach `restart` (S5), nach `stop` und `start` (S7)
  und bei der `502`-Messung fand das Gateway den Dienst jedes Mal wieder, ohne dass es selbst neu gestartet wurde. Ein
  ruhiger Stream lief 90 s ohne Abbruch.
- **1 Sekunde Wartezeit nach `onopen` (5.2):** **nicht gezielt gemessen.** In S3, S4, S5 und S7 ging keine Nachricht
  verloren und keine stand doppelt. Dass eine Nachricht genau in der Lücke zwischen Stream und Verlauf liegt, wurde nicht
  absichtlich herbeigeführt.
- **Meldung D nach höchstens 30 s weg (7.5):** bestanden, 5,1 s nach dem Befehl bei S5 und 1,8 s nach dem Start bei S7.
- **`docker compose ps --format …` bei S1 (7.1):** bestanden, genau eine Zeile beim `gateway`.
- **Dauer der Tests des `chat-service` mit dem Postgres-Container (3.1):** Die Testklassen des `chat-service` brauchen
  zusammen 116,6 s, `mvn clean test` für beide Dienste 221 s. Ohne Vergleichswert von vorher lässt sich nicht sagen,
  wie viel länger es dadurch dauert. Das wurde nicht gemessen.
