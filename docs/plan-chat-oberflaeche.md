# Chat-Oberfläche — Umsetzungsplan

**Ziel:** Zwei Browserfenster unter `http://localhost:8080` chatten miteinander. Die Seite (`web-ui`) zeigt den
Verlauf eines Raums, sendet Nachrichten und zeigt live, was andere schreiben, auch nach einem Abbruch ohne
Verpasstes und ohne Doppelte. Ein nginx-Gateway ist der einzige offene Port. Der `chat-service` bekommt dafür
einen Lese-Endpunkt `GET /messages`.

**Bezug:** [`PLANUNG.md`](../PLANUNG.md) Abschnitte 2.2 (Clients), 3.1 (Container-Übersicht) und 3.4
(Nachrichtenfluss), Bewertung 3.
**Spezifikation:** [`spec-chat-oberflaeche.md`](spec-chat-oberflaeche.md). Sie steht im Git-Log **vor** diesem Plan.
**Vorbild:** [`plan-live-zustellung.md`](plan-live-zustellung.md).

Dieser Plan ist das Drehbuch für die KI. Sie schreibt den Code, Schritt für Schritt nach diesem Plan. Pro
Schritt gibt es einen Auftrag. Ich lese, was sie liefert, lasse den Test laufen und korrigiere, **bevor** ich committe.

## Spielregeln für diesen Plan

- **Vor Schritt 1:** Spezifikation committen, dann Plan committen, dann **pushen**. Erst danach beginnt Schritt 1.
- **Ab dem ersten Push ändert sich am bestehenden Plan nichts mehr.** Muss ich doch umplanen, bleibt der alte
  Text stehen, und die Änderung kommt als eigener Eintrag mit **Änderungsgrund** in den Abschnitt
  «Änderungen am Plan», in einem eigenen Commit. Die einzige Ausnahme ist das Feld **«Geprüft und korrigiert»**.
- **Ein Commit pro Schritt.** Jeder Commit der KI endet mit
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- **Vor jedem Commit** stellt mir die KI 2 bis 3 Fragen zum Code, den sie in diesem Schritt geschrieben hat
  (`.claude/rules/grill-regeln.md`). Ich committe erst, wenn ich geantwortet habe. Die Antworten stehen als
  Stichwort im Feld «Geprüft und korrigiert».
- **Gemessen wird nur, was wirklich gelaufen ist.** «Läuft» steht erst im Plan, wenn der Befehl dazu gelaufen ist.

## Globale Vorgaben

Diese Punkte gelten für **jeden** Auftrag und stehen darum nicht in jedem einzeln.

**Für alles:**

- **Code auf Englisch**, Kommentare, Doku und Commit-Messages **auf Deutsch** (`CLAUDE.md`).
- **Keine verschachtelten Aufrufe**, ein Ergebnis pro Zeile in einer benannten Variable. Gilt auch in Tests.
- **Über jeder Klasse, Methode, Funktion und Komponente ein Kommentar**, der erklärt, *warum* es sie gibt. Auch bei Tests.
- **Sprechende Namen** in ganzen Wörtern, keine Abkürzungen ausser `i` und `j` in Schleifen.
- **Keine Vorrats-Abstraktionen**: kein Interface mit einer einzigen Implementierung, keine Factory für ein Produkt.
- **Test vor Code**: erst der Test, der fehlschlägt, dann der Code, der ihn grün macht. Die KI zeigt mir den roten Test.
- **Kein `ports:`-Eintrag** in `docker-compose.yml` ausser beim `gateway` (`8080:80`). Keine Geheimnisse im Repository.
- Voraussetzung: Docker läuft (Testcontainers, Builds).

**Für den `chat-service` (Schritte 1 bis 4):**

- Java 21, Spring Boot und Spring MVC wie im Eltern-POM. **Kein JPA**, `JdbcTemplate` mit SQL im Code.
- **Keine Streams, keine Lambdas, keine Methodenreferenzen**: `scripts/check-code-rules.sh chat-service` prüft das.
  Ausnahme sind nur die drei Rückrufe am `SseEmitter`, die es schon gibt.
- Lombok nur für `@Slf4j` und `@RequiredArgsConstructor`, Java-`record` für Datenklassen.
- **Nie den Nachrichteninhalt loggen.**
- Pakete wie bisher: `config`, `controller`, `dto`, `service` unter `ch.benedict.m321.chatservice`.

**Für `web-ui` (Schritte 5 bis 19):**

- React mit Funktionskomponenten, TypeScript im strengen Modus, **kein `any`**. Vite zum Bauen, Vitest mit jsdom und
  React Testing Library zum Testen (Spezifikation 3.3).
- **Keine weiteren Abhängigkeiten** ohne Begründung: kein Router, kein State-Manager, kein CSS-Framework, kein
  HTTP-Paket (nur `fetch`). Jede neue Abhängigkeit nennt die KI mit einem Satz, wozu sie gebraucht wird.
- **Fremder Text nie als HTML.** Text steht in `{}`, `dangerouslySetInnerHTML` kommt nirgends vor (Spezifikation 5.6).
- Ausnahmen für React (Spezifikation 5.8): `.map` zum Anzeigen von Listen ist erlaubt. Pfeilfunktionen sind für
  Ereignisse wie `onClick` erlaubt, jede mit Kommentar. **Verboten** bleiben Ketten wie `.filter().map()` und `.reduce`.
- Kein `console.log` im fertigen Code.
- **Titel der Tests auf Englisch** (Code auf Englisch). Die zwei Pflichttests heissen genau
  `shows foreign text as plain text` (S6) und `shows no message twice after reconnecting` (S5). Spezifikation 7.9
  beschreibt sie als «zeigt fremden Text als Text an» und «zeigt nach einer Neuverbindung keine Nachricht doppelt».
- Auf dem Rechner ist nur Docker nötig. Verbindlich ist darum dieser Befehl: `docker build --target test --progress=plain web-ui`.
  Zum schnelleren Wiederholen darf die KI `docker run` mit eingehängtem Ordner benutzen. Ein Schritt gilt erst als
  fertig, wenn der verbindliche Befehl grün ist.
- Die Dateien in `web-ui/src/` heissen wie in der Tabelle der Spezifikation (3.3).

## Reihenfolge im Überblick

| # | Schritt | Commit-Message | Szenario |
|---|---|---|---|
| 1 | Anbindung an Postgres | `feat: chat-service mit Postgres-Anbindung und Test-Container` | – |
| 2 | Nur lesen und Start ohne Postgres | `test: Verbindung des chat-service darf nur lesen, Start ohne Postgres` | – |
| 3 | Verlauf-Abfrage | `feat: Verlauf aus der Datenbank lesen (MessageHistoryRepository)` | S2 |
| 4 | Endpunkt `GET /messages` | `feat: Verlauf-Endpunkt GET /messages` | S2 |
| 5 | Gerüst von `web-ui` | `feat: web-ui Gerüst mit React, Vite, Vitest und Dockerfile` | S1 |
| 6 | Regelprüfung für `web-ui` | `test: Regelprüfung für web-ui (TypeScript)` | S8 |
| 7 | Gateway und Stack | `feat: gateway (nginx) und web-ui im Stack, einziger offener Port 8080` | S1, S5 |
| 8 | Raumliste und Sitzungsdaten | `feat: Raumliste und Sitzungsdaten der Seite` | S2, S3 |
| 9 | Nachrichtenliste ohne Doppelte | `feat: Nachrichtenliste ohne Doppelte (addMessage, rebuildMessages)` | S3, S5 |
| 10 | Aufrufe an den Server | `feat: Aufrufe der Seite an den Server (Senden und Verlauf)` | S7 |
| 11 | Raum laden, Stream, Neuverbinden | `feat: Raum laden, Stream und Neuverbinden (roomConnection)` | S2, S4, S5 |
| 12 | Anmeldung | `feat: Anmeldung mit Namensregeln` | S2 |
| 13 | Eine Nachricht anzeigen | `feat: Eine Nachricht anzeigen, fremder Text bleibt Text` | S3, S6 |
| 14 | Nachrichtenliste und Scrollen | `feat: Nachrichtenliste mit Scrollen` | S3 |
| 15 | Eingabe und Senden | `feat: Eingabefeld und Senden mit den Meldungen A und B` | S3, S6, S7 |
| 16 | Chat-Bildschirm | `feat: Chat-Bildschirm mit Verlauf, Stream und Meldungen C bis F` | S2, S5, S7 |
| 17 | Raumliste und Raumwechsel | `feat: Raumliste und Raumwechsel ohne Neuladen` | S4 |
| 18 | Extra Smileys | `feat: Extra Smileys` | – |
| 19 | Extra blinkender Tab | `feat: Extra blinkender Tab` | – |
| 20 | README | `docs: README um die Chat-Oberfläche ergänzen` | S8 |
| 21 | Abnahme und Messwerte | `docs: Messwerte der Chat-Oberfläche nachtragen` | S1 bis S8 |

**Warum diese Reihenfolge:**

- **Backend zuerst (1 bis 4).** Der Verlauf ist die einzige Änderung am bestehenden Code und die Grundlage für S2. Der
  Schritt kann mit `curl` und Tests geprüft werden, ohne dass es eine Seite gibt. Schritt 1 stellt auch die alten
  Tests wieder grün, weil der `chat-service` ab jetzt eine Datenbank erwartet.
- **Dann das Gerüst und der Stack (5 bis 7).** Erst wenn eine leere Seite über `localhost:8080` und das Gateway
  erreichbar ist, lassen sich S1 und die Weiterleitungen (`/api`, Stream, Neustart) prüfen. Die Regelprüfung (6) liegt
  vor dem ersten echten Code der Seite, damit jeder spätere Schritt schon geprüft wird.
- **Dann die Logik ohne Oberfläche (8 bis 11).** Raumliste, Liste ohne Doppelte, Aufrufe und Verbindung sind reiner
  Code mit Tests, ohne dass jemand klicken muss. Dort stecken die schwierigen Fälle: nichts doppelt (S5), nichts
  verpassen (S5) und der Raumwechsel (S4). Erst wenn sie stehen, kommen die Bildschirme darauf.
- **Dann die Bildschirme von innen nach aussen (12 bis 17).** Anmeldung, einzelne Nachricht, Eingabe, ein Raum, zuletzt
  der Raumwechsel. Jeder Schritt baut auf dem vorigen auf und bringt ein Szenario ein Stück weiter.
- **Extras erst danach (18, 19).** Sie ändern den Vertrag nicht und dürfen keines der Szenarien stören. Fehlt am Ende die
  Zeit, fallen sie weg, ohne dass ein Szenario leidet.
- **Zum Schluss README und Messen (20, 21).** Gemessen wird erst, wenn alles steht.

---

## Schritt 1: Anbindung an Postgres

**Ziel:** Der `chat-service` kann sich mit Postgres verbinden (Spezifikation 3.1): die drei Abhängigkeiten, der
`datasource`-Block in `application.yml` und die Variablen im Compose-Eintrag. Alle Tests, die den ganzen Dienst
starten, bekommen einen Postgres-Container mit derselben `init.sql` wie der Stack und sind danach wieder grün.

**Warum an dieser Stelle:** Der Verlauf (Schritte 3 und 4) braucht die Datenbank. Schon mit der neuen
`application.yml` startet der Dienst ohne Datenbank-Einstellungen nicht mehr. Darum müssen die alten Tests und der
Compose-Eintrag **in diesem** Schritt mitziehen, damit nie ein Commit entsteht, in dem Tests oder Stack nicht laufen.
Dass die Verbindung nur lesen kann, wird erst im nächsten Schritt bewiesen, getrennt vom Umbau der Tests.

**Auftrag an die KI:**
> Lies `CLAUDE.md`, `docs/spec-chat-oberflaeche.md` (Abschnitte 3.1 und 3.4), `batch-writer/pom.xml`,
> `batch-writer/src/main/resources/application.yml` und `batch-writer/src/test/.../PostgresTestContainer.java`.
> Ändere zuerst **nur** `chat-service/pom.xml` und `application.yml` (1 und 2 unten) und lass `mvn -pl chat-service test`
> laufen: Die bisherigen Tests müssen jetzt rot sein, weil die Platzhalter für die Datenbank nicht aufgelöst werden. Zeig
> mir das. Dann: (1) Ergänze in `chat-service/pom.xml` `spring-boot-starter-jdbc`, `org.postgresql:postgresql` (runtime)
> und `org.testcontainers:postgresql` (test), dieselben wie im `batch-writer`. (2) Ergänze in `application.yml` den
> `datasource`-Block aus Spezifikation 3.1, mit `readOnlyMode=always` in der URL und `hikari.read-only: true`, ohne
> Vorgabewerte für Datenbankname, Benutzer und Passwort. (3) Baue `PostgresTestContainer` im Testordner des
> `chat-service`, an **einer** Stelle, mit derselben `init.sql` wie im Stack. (4) Gib allen Testklassen, die den ganzen
> Dienst starten (suche nach `@SpringBootTest` und nach Tests, die selbst eine Instanz starten, zum Beispiel
> `TwoInstancesIntegrationTest`), diesen Container, **ohne Lambdas und ohne `@DynamicPropertySource`**, denn
> `check-code-rules.sh chat-service` verbietet Lambdas. Die Tests setzen dafür nicht `spring.datasource.url`, sondern
> die Platzhalter `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER` und `POSTGRES_PASSWORD`, damit die
> URL aus `application.yml` samt `readOnlyMode=always` im Test wirklich benutzt wird. (5) Ergänze in
> `docker-compose.yml` beim `chat-service` die Variablen `POSTGRES_HOST: postgres`, `POSTGRES_USER`,
> `POSTGRES_PASSWORD` und `POSTGRES_DB`, gleich wie beim `batch-writer`, ohne `depends_on` auf `postgres`. Führe die
> Kommentare oben und unten in der Datei **noch nicht** nach, das kommt in Schritt 7. Nichts committen.

**Test:**
1. Nach (1) und (2), vor (3) und (4): `mvn -pl chat-service test` ist **rot**. Die KI zeigt es mir.
2. Nach (3) bis (5): `mvn -pl chat-service test` ist grün, alle bisherigen Tests.
3. `docker compose up -d --build`: Der `chat-service` läuft (`docker compose ps`), im Log steht kein Fehler zur Datenbank.

**Geprüft und korrigiert:**

- Rot nicht eingetreten: Nach `pom.xml` und `application.yml` waren die 53 alten Tests grün, nicht rot wie im Plan.
  Vermutete Ursache: unaufgelöste Platzhalter bleiben stehen, und der Pool ist träge. Schritt 2 misst es.
- Der Container steckt in allen 8 Testklassen und in `TwoInstancesIntegrationTest` (über Kommandozeilen-Argumente),
  weil die Tests ab Schritt 3 die Datenbank brauchen.
- Gemessen: 53 Tests grün, `docker compose up -d --build` läuft, `check-code-rules.sh chat-service` `PASS`.
- Nicht von uns: 77 Fehlerzeilen «redeclare auto-delete queue(s)» standen schon vorher im Log.
- Platzhalter statt URL, damit die URL aus `application.yml` gilt. Zugriff erst beim ersten Aufruf. Kein `depends_on`,
  weil Senden und Stream über RabbitMQ laufen.

---

## Schritt 2: Nur lesen und Start ohne Postgres

**Ziel:** Zwei Tests beweisen zwei Annahmen aus Spezifikation 3.1: Die Verbindung des `chat-service` zur Datenbank kann
lesen, aber nicht schreiben (`INSERT` wird abgelehnt). Und der Dienst startet auch, wenn Postgres nicht da ist.

**Warum an dieser Stelle:** Der `batch-writer` soll der **einzige** Schreiber bleiben (Spezifikation 3.5), und dass die
beiden Einstellungen `readOnlyMode=always` und `read-only: true` das wirklich erzwingen, ist bisher nur behauptet. Das
gilt auch für «Start ohne Postgres»: Die Spezifikation sagt, HikariCP öffne die erste Verbindung erst beim ersten Aufruf.
Beides steht dort als erwartet, nicht als gemessen. Ein eigener Schritt trennt dieses Messen vom Umbau der Tests in
Schritt 1. Zeigt ein Test etwas anderes als die Spezifikation, ist das ein Eintrag unter «Änderungen am Plan».

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 3.1 und 3.5). Schreibe `ReadOnlyConnectionIntegrationTest`
> (echter Postgres per Testcontainers, die Platzhalter aus Schritt 1): Ein `SELECT` über die Verbindung des Dienstes
> funktioniert, ein `INSERT` in die Tabelle `message` über genau diese Verbindung wird von Postgres abgelehnt. Schreibe
> `StartWithoutPostgresIntegrationTest`: Der Spring-Kontext startet, obwohl die Platzhalter auf eine Datenbank zeigen, die
> es nicht gibt (kein Container). Dieser Test bekommt absichtlich keinen Postgres-Container. Mach danach die
> **Gegenprobe** für den ersten Test: Entferne kurz `readOnlyMode=always` und `read-only: true` aus `application.yml`,
> zeig mir, dass der `INSERT`-Test dann rot wird, und setze die Zeilen wieder ein. Zeig mir beide Läufe. Nichts
> committen.

**Test:** `ReadOnlyConnectionIntegrationTest` und `StartWithoutPostgresIntegrationTest` (neu), dazu alle Tests des
`chat-service` mit `mvn -pl chat-service test`. Weil die Tests nach Schritt 1 gleich grün sein können, ersetzt die
**Gegenprobe** den roten Start: ohne die beiden Einstellungen ist der `INSERT`-Test rot, mit ihnen grün.

**Geprüft und korrigiert:**

- Gemessen: Beide neuen Tests grün, alle 56 Tests des `chat-service` grün, `check-code-rules.sh chat-service` `PASS`.
- Gegenprobe: Ohne `readOnlyMode=always` und `read-only: true` schlug der `INSERT`-Test fehl («Der INSERT hätte
  abgelehnt werden müssen»). Danach beide Zeilen wieder eingesetzt, `application.yml` ist unverändert. Nicht getrennt
  gemessen, welche der beiden Einstellungen allein reicht.
- Nebenwirkung in der Gegenprobe: Der durchgegangene `INSERT` hinterliess eine Zeile, darum schlug dort auch der
  `SELECT`-Test fehl (erwartet 0, war 1).
- Spezifikation 3.1 bestätigt: Der Dienst startet ohne erreichbaren Postgres, der Pool öffnet die erste Verbindung erst
  beim ersten Zugriff.
- Korrigiert nach der Regelprüfung: `assertThrows` (Lambda) ersetzt durch `try`/`catch` mit `fail`, die Klasse mit
  mehrzeiliger Annotation bekam eine kleine Initializer-Klasse, damit der Kommentar direkt über der Klasse steht.
- Test ohne Container, damit er beweist, dass der Dienst ohne Datenbank startet. Der `INSERT`-Test erwartet eine
  Ausnahme, das `fail` macht den Fall «Schreiben geht» sichtbar. Die Gegenprobe zeigt, dass der Test wirklich die
  Einstellungen prüft, denn ein grüner Test könnte auch bedeuten, dass er nichts prüft.
---

## Schritt 3: Verlauf-Abfrage

**Ziel:** Eine Klasse `MessageHistoryRepository` im Paket `service`, die die Abfrage aus Spezifikation 3.1 ausführt
und die neuesten `limit` Nachrichten eines Raums als `List<ChatMessage>` zurückgibt, **die älteste zuerst**.

**Warum an dieser Stelle:** Die Abfrage ist der Kern des Endpunkts und lässt sich allein gegen die Datenbank testen,
ohne HTTP. Fehler in Reihenfolge und Zeitstempel sind hier am einfachsten zu sehen.

**Auftrag an die KI:**
> Lies `CLAUDE.md`, `docs/spec-chat-oberflaeche.md` (Abschnitte 2.2, 2.5 und 3.1), `postgres/init.sql` und
> `batch-writer/src/main/.../service/MessageRepository.java`. Schreibe zuerst `MessageHistoryRepositoryIntegrationTest`
> (Postgres per Testcontainers). Die Testdaten schreibt der Test über eine **eigene, schreibende** Verbindung zum
> Container, denn die Verbindung des Dienstes ist nur lesend (Schritt 1). Der Test prüft: Es kommen die neuesten
> `limit` Nachrichten, nicht die ältesten. Sie stehen mit der ältesten zuerst. Nachrichten anderer Räume fehlen. Bei
> gleichem `sent_at` entscheidet `id`, die Reihenfolge ist immer gleich. Ein leerer Raum gibt eine leere Liste. Die
> Felder entsprechen dem Record `ChatMessage` (`sent_at` wird zu `sentAt` als `Instant`). Zeig mir den fehlschlagenden
> Test. Dann schreibe `MessageHistoryRepository` mit **genau** der Abfrage aus 3.1 (`ORDER BY sent_at DESC, id DESC
> LIMIT ?`), die Liste danach umgedreht. Den `RowMapper` schreibst du als kleine Klasse, **nicht als Lambda**. Nichts
> committen.

**Test:** `MessageHistoryRepositoryIntegrationTest` (neu). **Zuerst rot**, dann grün.

**Geprüft und korrigiert:**

- Rot gezeigt: Der Test stand zuerst allein, Maven brach mit `cannot find symbol: class MessageHistoryRepository` ab
  (der Test liess sich nicht übersetzen, eine fehlgeschlagene Zusicherung gab es noch nicht).
- Gemessen: 5 neue Tests grün, alle 61 Tests des `chat-service` grün, `check-code-rules.sh chat-service` `PASS`.
- Der `RowMapper` ist eine kleine Klasse (`ChatMessageRowMapper`, innerhalb des Repositorys), kein Lambda.
- Ergänzung gegenüber dem Auftrag: Der Test löscht seine Zeilen nach jedem Lauf (`@AfterEach`), weil der Container von
  allen Testklassen geteilt wird. Sonst würde der `SELECT`-Test aus Schritt 2 (erwartet 0 Zeilen) je nach Reihenfolge rot.
- Nicht gemessen: Ob der Test zur `id`-Sortierung rot würde, wenn `id DESC` fehlt (keine Gegenprobe gemacht).
- `DESC` mit `LIMIT` holt die neuesten Nachrichten, danach wird die Liste umgedreht, damit die älteste oben steht.
- Der Test schreibt über eine eigene Verbindung, weil die Verbindung des Dienstes nur lesend ist.
- Spalte `sent_at` hat nur 6 Nachkommastellen, also kann `sent_at` gleich sein. Ohne `id DESC` kämen bei `LIMIT`
  manchmal `id1` und `id2`, manchmal `id2` und `id3`. Die zweite Sortierung macht die Reihenfolge immer gleich.

---

## Schritt 4: Endpunkt `GET /messages`

**Ziel:** `MessageController` bekommt neben `POST /messages` die Methode für `GET /messages?roomId=…&limit=…`
(Spezifikation 2.5, 3.1). `limit` ist optional, Standard 50, über 200 wird auf 200 gekürzt. Ungültige Werte geben `400`.

**Warum an dieser Stelle:** Erst jetzt ist der Vertrag aus 2.5 am `chat-service` vollständig. Ohne den Endpunkt gibt es
für die Seite keinen Verlauf. Die Prüfung der Parameter gehört in den Controller, die Abfrage steht schon (Schritt 3).

**Auftrag an die KI:**
> Lies `CLAUDE.md`, `docs/spec-chat-oberflaeche.md` (Abschnitte 2.5 und 3.1) und
> `chat-service/.../controller/MessageController.java`. Schreibe zuerst die Tests in
> `MessageControllerIntegrationTest` (oder einer neuen Testklasse im gleichen Ordner): Die älteste Nachricht steht
> zuerst. Ohne `limit` kommen höchstens 50, mit `limit=500` höchstens 200 (lege 250 Zeilen an). `limit=0`,
> `limit=-1`, `limit=abc` und `limit=1.5` geben `400`, ebenso eine fehlende oder ungültige `roomId`. Ein leerer Raum gibt
> `[]`. Die JSON-Felder heissen `roomId`, `senderName`, `sentAt` und nicht `room_id`. Zeig mir den fehlschlagenden
> Test. Dann ergänze die Methode in `MessageController`: Gib `ChatMessage` zurück, denselben Record wie im Stream, damit
> die JSON-Namen automatisch stimmen. Für `500` bei ausgefallener Datenbank braucht es **keinen** eigenen Code, das ist
> die Standardantwort von Spring. Passe den Kommentar der Klasse an, er nennt noch das `web-gateway`. Nichts committen.

**Test:** die neuen Tests in `MessageControllerIntegrationTest`. **Zuerst rot**, dann grün. Danach alle Tests des
`chat-service`: `mvn -pl chat-service test`.

**Geprüft und korrigiert:**

- Rot gezeigt: Die 9 neuen Tests schlugen alle mit `405` fehl, weil es `GET /messages` noch nicht gab. Die 2 alten
  POST-Tests blieben grün.
- Gemessen: 11 Tests der Klasse grün, mit `clean` alle 70 Tests des `chat-service` grün, `check-code-rules.sh
  chat-service` `PASS`. Getestet sind Reihenfolge, Standard 50, Kürzen auf 200, kleines `limit`, ungültiges `limit`
  und `roomId` (`400`), leerer Raum, JSON-Feldnamen.
- Ergänzung gegenüber dem Auftrag: `createWritingJdbcTemplate()` steht jetzt in `PostgresTestContainer`, damit der
  Repository-Test (Schritt 3) und der Controller-Test dieselbe schreibende Verbindung benutzen und sie nicht doppelt
  bauen.
- Beobachtung: Ein Lauf ohne `clean` brach mit `failed to discover tests` ab (`NoClassDefFoundError: SseTestClient`),
  Ursache waren gemischte, veraltete Dateien in `target/`, nicht der Code. Mit `mvn -pl chat-service clean test` ist
  es weg.
- Nicht gemessen: die `500`-Antwort bei ausgefallenem Postgres (kein eigener Code, kein Test) und der Endpunkt im
  laufenden Stack (folgt in Schritt 7). In `ChatMessage.java` und `RabbitConfig.java` steht noch «web-gateway», nicht
  Teil dieses Schritts.
- `limit` ist ein `int`: `abc` und `1.5` lehnt Spring selbst mit `400` ab, weil die Umwandlung scheitert. `0` und `-1`
  wären gültige Zahlen, darum prüft der Controller selbst auf mindestens 1 (Spezifikation 2.5).
- Werte über 200 werden auf 200 gekürzt und nicht abgelehnt, weil die Zahl nicht falsch, sondern nur zu gross ist.
- Die Methode gibt direkt `ChatMessage` zurück, denselben Record wie der Stream mit denselben Feldern. Eine zweite
  Klasse wäre eine Doppelung, die auseinanderlaufen könnte.

---

## Schritt 5: Gerüst von `web-ui`

**Ziel:** Ein Ordner `web-ui/` mit React, TypeScript und Vite. Eine leere Seite mit dem Titel «Gadu Chat» und **einem**
Test. Ein `Dockerfile` mit drei Stufen (`build`, `test`, nginx), eine `.dockerignore`, ein `package-lock.json`.

**Warum an dieser Stelle:** Ohne Gerüst lässt sich weder bauen noch testen noch das Gateway prüfen. Mit einer fast leeren
Seite zeigt sich zuerst, ob Docker, Vite und Vitest zusammenspielen, bevor Code von Bedeutung darauf liegt.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 1.3, 3.3 und 4). Schreibe zuerst einen Test
> `App.test.tsx`: Die Seite zeigt den Text «Gadu Chat». Lege dafür das Gerüst an: `package.json` mit den Skripten
> `dev`, `build` und `test`, wobei `test` genau `vitest run --reporter=verbose` ist (3.3), die Einstellungen für Vite
> und Vitest mit jsdom, `tsconfig`, `index.html` mit dem Titel «Gadu Chat», `src/main.tsx`, eine leere `src/App.tsx`.
> Auf dem Rechner ist kein npm nötig: erzeuge `package-lock.json` mit
> `docker run --rm -v "$PWD/web-ui":/app -w /app node:22-alpine npm install`. Zeig mir den fehlschlagenden Test. Dann
> fülle `App.tsx`, bis er grün ist. Schreibe `web-ui/Dockerfile` mit den drei Stufen aus 3.3: `build` auf `node:22-alpine`
> (`npm ci`, `npm run build`), `test` auf Basis von `build` (`npm test`), letzte Stufe `nginx:1.30-alpine`, die nur
> `dist/` nach `/usr/share/nginx/html` kopiert. Dazu `.dockerignore` mit `node_modules` und `dist`. Nenne mir die
> gewählten Versionen von React, Vite und Vitest. Nichts committen.

**Test:**
1. `docker build --target test --progress=plain web-ui` endet mit Exit-Code `0`, die Ausgabe nennt den Test mit Namen.
2. `docker build -t web-ui-pruefung web-ui` gelingt, und
   `docker run --rm web-ui-pruefung cat /usr/share/nginx/html/index.html` enthält «Gadu Chat».
3. `git status` zeigt weder `node_modules/` noch `dist/` (stehen schon in `.gitignore`).

Der Test aus 1 **zuerst rot** (Seite fehlt), dann grün.

**Geprüft und korrigiert:**

- Rot gezeigt: Der Test stand zuerst allein, `docker build --target test` brach in der Stufe `build` ab
  (`TS2307: Cannot find module './App'`). Der Test selbst lief noch nicht, «rot» heisst hier «nicht übersetzbar».
- Gemessen: `docker build --target test` endet mit Exit-Code `0`, die Ausgabe nennt `src/App.test.tsx > App > shows the
  title Gadu Chat` (1 Test bestanden). `docker build -t web-ui-pruefung web-ui` gelingt, `index.html` im Image enthält
  `<title>Gadu Chat</title>`. `git status -uall` zeigt weder `node_modules/` noch `dist/` (`node_modules` ist
  ignoriert, `dist/` entsteht nur im Docker-Build). Das Prüf-Image wurde wieder entfernt.
- Gewählte Versionen (aus `npm install`, nicht einzeln gegen Release-Hinweise geprüft): React und React DOM ^19.3.1,
  Vite ^8.4.4, Vitest ^5.1.2, TypeScript ^7.1.2, jsdom ^31.3.0, Testing Library react ^16.3.3 und jest-dom ^8.0.0,
  Node im Container v22.24.0.
- Entscheide von mir: Das Skript `build` ist `tsc --noEmit && vite build`, ein Typfehler bricht also den Build ab.
  `tsconfig.json` schliesst `src` ganz ein, der Build prüft damit auch die Testdateien auf Typfehler.
- Die Stufe `test` läuft einzeln, weil ein fehlgeschlagener Test sonst jeden Start des Stacks verhindern und
  verlangsamen würde.
- `vitest run` macht genau einen Durchgang. Ohne `run` würde der Beobachtungsmodus unendlich laufen.
- `package-lock.json` hält die genauen Versionen fest, `npm ci` installiert genau danach und bricht ab, wenn die Datei
  nicht zu `package.json` passt. So bekommt jeder Build dieselben Pakete.

---

## Schritt 6: Regelprüfung für `web-ui`

**Ziel:** `scripts/check-code-rules.sh web-ui` prüft die Regeln aus Spezifikation 5.8 für TypeScript: ein Kommentar
über jeder Funktion und Komponente, keine Ketten wie `.filter().map()` und kein `.reduce`, kein
`dangerouslySetInnerHTML`, keine `.env` und kein `node_modules` im Repository. Das Skript endet mit Exit-Code `0`,
wenn alles stimmt, sonst mit `1`.

**Warum an dieser Stelle:** Vor dem ersten echten Code der Seite. So prüft das Skript jeden folgenden Schritt, und
Verstösse fallen sofort auf statt erst am Ende. Heute kennt das Skript nur Java-Dateien: Auf `web-ui` würde es
fälschlich alles bestehen, weil es dort nichts zu prüfen findet.

**Auftrag an die KI:**
> Lies `CLAUDE.md`, `docs/spec-chat-oberflaeche.md` (Abschnitt 5.8) und `scripts/check-code-rules.sh`. Erweitere das
> Skript so, dass es für `web-ui` die TypeScript-Dateien (`*.ts`, `*.tsx`, ohne `node_modules` und `dist`) prüft. Die
> Regeln für Java bleiben unverändert, `scripts/check-code-rules.sh` ohne Argument und mit `chat-service` verhalten
> sich wie bisher. Ohne `--strict`, denn das Wort «stream» kommt in `web-ui` legitim vor. Das Skript bleibt, wie es ist,
> eine Näherung mit regulären Ausdrücken. Nenne im Kopf des Skripts die **bekannten Grenzen** dieser Näherung. Zeig mir
> zuerst, dass die Prüfung für `web-ui` heute auf nichts anschlägt, und dann je eine kurze Probe, die sie rot macht:
> eine Funktion ohne Kommentar, eine Kette `.filter(x).map(y)`, ein `.reduce`, ein `dangerouslySetInnerHTML`. Lösche die
> Proben danach wieder. Nichts committen.

**Test:**
1. `scripts/check-code-rules.sh web-ui` meldet `PASS` für jede Prüfung und endet mit Exit-Code `0`.
2. Mit je einer Probedatei: jede der vier Proben gibt `FAIL` und Exit-Code `1`. Die Proben liegen nicht im
   Repository.
3. `scripts/check-code-rules.sh` und `scripts/check-code-rules.sh chat-service` verhalten sich wie vor dem Schritt.

**Geprüft und korrigiert:**

- Vorher gemessen: `scripts/check-code-rules.sh web-ui` meldete überall `PASS` (auch «1 Dateien geprüft»), selbst mit
  einer Probedatei voller Verstösse.
- Gemessen: Für `web-ui` sechs `PASS` und Exit-Code `0` (5 TypeScript-Dateien). Vier Proben (Funktion ohne Kommentar,
  Kette `.filter(x).map(y)` auch über mehrere Zeilen, `.reduce`, `dangerouslySetInnerHTML`) geben je `FAIL` und
  Exit-Code `1`. Die Proben lagen nur kurz da und sind gelöscht. Die alte Fassung aus Git und die neue geben für
  `[]`, `chat-service`, `batch-writer --strict` und `chat-service --strict` dieselben Exit-Codes und dieselbe Ausgabe.
  `docker build --target test web-ui` bleibt grün.
- Gefunden und korrigiert: Die neue Prüfung fand gleich einen Verstoss im eigenen Test aus Schritt 5, über `it(...)`
  fehlte der Kommentar. Er steht jetzt in `App.test.tsx`.
- Entscheide von mir: Die Java-Regeln laufen nur bei Ordnern mit Java-Dateien, die TypeScript-Regeln nur bei `.ts` und
  `.tsx`. Ordner ohne beides werden wie bisher als Java geprüft. Das `if` um den Java-Teil ist nicht neu eingerückt,
  damit der Java-Code Zeile für Zeile gleich bleibt. Die bekannten Grenzen stehen im Kopf des Skripts.
- Nicht gemessen: Wie das Skript bei echtem React-Code mit JSX reagiert (zum Beispiel `.map` in einer Liste). Das
  zeigt sich ab Schritt 8.
- Der Kommentar muss in der Zeile direkt über der Funktion stehen. Dürfte eine Leerzeile dazwischen stehen, könnte ein
  Kommentar, der zu etwas ganz anderem gehört, für die nächste Funktion mitzählen.
- Das Wort «stream» wird in `web-ui` nicht verboten: Verboten sind in TypeScript nicht Wörter, sondern Ketten wie
  `.filter().map()` und `.reduce`, und die Seite öffnet einen Event-Stream.
- Ein Skript, das alles verspricht, aber Lücken hat, gibt falsche Sicherheit, denn `PASS` hiesse dann «nichts
  gefunden» und nicht «alles in Ordnung». Eine Stelle, die es übersieht: eine Methode in einer Klasse, die weder
  `function` noch `=>` enthält.

---

## Schritt 7: Gateway und Stack

**Ziel:** Ein nginx im Ordner `gateway/` mit `Dockerfile` und `nginx.conf` (Spezifikation 3.2). In
`docker-compose.yml` die Dienste `web-ui` und `gateway`, `gateway` mit `ports: ["8080:80"]` und
`depends_on: [web-ui, chat-service]`. Die Kommentare oben und unten in der Datei sind nachgeführt. Danach ist
`http://localhost:8080` der einzige offene Port.

**Warum an dieser Stelle:** Erst mit dem Gateway erreicht der Browser den `chat-service`. Die Konfiguration trägt S1
(ein offener Port), S5 (Neustart, `resolver`) und den ruhigen Stream (`proxy_read_timeout`). Alle drei lassen sich mit
`curl` prüfen, bevor die Seite etwas anzeigt. Das Gateway ist reine Konfiguration, darum folgt es direkt auf das Gerüst
der Seite.

**Auftrag an die KI:**
> Lies `CLAUDE.md`, `docs/spec-chat-oberflaeche.md` (Abschnitte 2.1, 3.2, 3.4 und 7.1) und `docker-compose.yml`. Schreibe
> `gateway/Dockerfile` (`FROM nginx:1.30-alpine` und eine Zeile, die `nginx.conf` als
> `/etc/nginx/conf.d/default.conf` ins Image kopiert) und `gateway/nginx.conf` **genau** nach 3.2: `resolver
> 127.0.0.11 valid=5s`, die Variablen `$chat_service` und `$web_ui`, `location = /api/stream` mit
> `proxy_buffering off`, `proxy_http_version 1.1`, `proxy_set_header Connection ""` und `proxy_read_timeout 1h`,
> `location /api/` mit `rewrite` und ohne eigenes Zeitlimit, `location /` an `web-ui:80`. Ergänze in
> `docker-compose.yml` die Dienste `web-ui` (`build: web-ui`, Netz `chat-net`, kein Port) und `gateway` (`build: gateway`,
> Netz `chat-net`, `ports: ["8080:80"]`, `depends_on: [web-ui, chat-service]`). Führe die Kommentare oben und unten in
> der Datei nach (Spezifikation 3.4). `.env.example` bleibt unverändert. Starte den Stack mit
> `docker compose up -d --build` und prüfe der Reihe nach die Befehle in «Test». Trage gemessene Werte ein, **nichts
> schönreden**: Schlägt ein Befehl fehl, nenne den Befehl, die Ausgabe und stopp. Nichts committen.

**Test:** (Spezifikation 7.1, 7.2, 7.5)
1. `docker compose up -d --build` endet ohne Fehler, `docker compose ps` zeigt alle Dienste laufend, `postgres` und
   `rabbitmq` «healthy».
2. `docker compose ps --format '{{.Name}} {{.Ports}}' | grep -- '->'` gibt **genau eine** Zeile beim `gateway` mit
   `0.0.0.0:8080->80/tcp`.
3. `curl -s http://localhost:8080` enthält «Gadu Chat».
4. Die `curl`-Befehle aus 7.2: drei Nachrichten senden (`202`), nach 1 Sekunde `GET /api/messages?...&limit=50` gibt
   sie in der richtigen Reihenfolge.
5. Der Stream-Befehl aus 7.5 («ruhiger Stream»): `curl -sN --max-time 90` auf Raum Coding läuft 90 Sekunden und endet
   mit `Exit: 28`.
6. `docker compose restart chat-service`, dann ein `POST` über das Gateway: Er klappt wieder, ohne dass das Gateway neu
   gestartet wurde (Auflösung des Namens, `resolver`).

**Geprüft und korrigiert:**

- Gemessen, alle sechs Punkte aus «Test»: `docker compose up -d --build` Exit `0`, alle Dienste laufen, `postgres` und
  `rabbitmq` «healthy». Genau eine Zeile mit `->`: `it3c-m321-gateway-1 0.0.0.0:8080->80/tcp, [::]:8080->80/tcp`
  (Port 8080 war vorher frei). `curl -s http://localhost:8080` enthält `<title>Gadu Chat</title>`. Drei `POST` über
  `/api/messages` gaben je `202`, nach 1 Sekunde gab `GET /api/messages?...&limit=50` «Erste», «Zweite», «Dritte» in
  dieser Reihenfolge (`200`, `sentAt` aufsteigend, Feldnamen wie in 2.2), vorher war der Verlauf `[]`. Der ruhige
  Stream auf den Raum Coding lief 1:30,01 Minuten und endete mit `Exit: 28`, die erste Zeile `: connected` kam an.
  Nach `docker compose restart chat-service` gab ein `POST` sofort `502` und eine Sekunde später `202`, das Gateway
  wurde nicht neu gestartet («Up 2 minutes»).
- Nicht gemessen: das `504` nach 60 Sekunden bei hängendem `chat-service`, das `502` bei gestopptem Dienst über
  längere Zeit, und ob die Seite im Browser ankommt (sie zeigt bisher nur den Titel, das folgt in Schritt 21).
- Kommentare in `docker-compose.yml` nachgeführt: oben nennt sie jetzt alle Dienste, die alte Aussage «KEINE
  Port-Freigabe» ist durch einen Hinweis beim `gateway` ersetzt. `.env.example` blieb unverändert.
- Die Vorgabe des Projekts: Nur die Web-App ist von aussen über localhost erreichbar, alle anderen Container
  veröffentlichen keine Ports. Die Dienste erreichen sich untereinander über das interne Netz `chat-net` und brauchen
  dafür keine Ports.
- Der `resolver` fragt den Docker-Namensdienst alle 5 Sekunden neu, weil der `chat-service` nach einem Neustart eine
  neue Adresse bekommen kann. Das wirkt nur, wenn das Ziel in `proxy_pass` eine Variable ist (`$chat_service`).
- Der Stream bekommt `proxy_read_timeout 1h`, weil er lange offen und oft ruhig ist und nicht nach 60 Sekunden Stille
  gekappt werden soll. Bei Senden und Verlauf gilt absichtlich der Standard von 60 Sekunden: Hängt der `chat-service`,
  antwortet das Gateway nach 60 Sekunden mit `504`. Korrigiert: `proxy_buffering off` hat damit nichts zu tun, es sorgt
  dafür, dass nginx jedes Ereignis des Streams sofort weitergibt, statt es zu sammeln.

---

## Schritt 8: Raumliste und Sitzungsdaten

**Ziel:** `rooms.ts` mit den 8 festen Räumen und `session.ts`, das `senderId`, `senderName` und `lastRoomId` im
`sessionStorage` liest und schreibt (Spezifikation 2.6 und die Entscheidungen am Anfang von Kapitel 2).

**Warum an dieser Stelle:** Beides ist reine Daten- und Speicherlogik ohne Oberfläche und ohne Netz. Alle Bildschirme
brauchen sie, und S3 hängt an der `senderId`: Zwei neue Fenster müssen zwei verschiedene bekommen, ein Neuladen dieselbe.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.6 und «Entscheidungen» am Anfang von Kapitel 2).
> Schreibe zuerst die Tests `rooms.test.ts` und `session.test.ts`: Es gibt 8 Räume in der Reihenfolge Allgemein,
> Gaming, Musik, Arbeit, Sport, Filme, Random, Coding, mit den UUIDs `00000000-0000-4000-8000-000000000001` bis
> `…008`. Die `senderId` ist beim ersten Aufruf eine neue UUID aus `crypto.randomUUID()` und wird im `sessionStorage`
> gespeichert, ein zweiter Aufruf gibt dieselbe zurück. `senderName` und `lastRoomId` lassen sich schreiben und lesen
> und sind vorher leer. Der offene Raum nach der Anmeldung ist `lastRoomId`, und wenn es ihn noch nicht gibt, der erste
> Raum der Liste. Zeig mir die fehlschlagenden Tests. Dann schreibe `rooms.ts` und `session.ts`. Nichts committen.

**Test:** `rooms.test.ts` und `session.test.ts` (neu), `docker build --target test --progress=plain web-ui`.
**Zuerst rot**, dann grün. Dazu `scripts/check-code-rules.sh web-ui`.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, beide neuen Testdateien scheiterten mit `Failed to resolve import
  "./rooms"`, der alte App-Test blieb grün. So kam der Fehler vom Test selbst und nicht vom Typprüfer im Build.
- Gemessen: `docker build --target test` Exit `0`, 12 Tests bestanden (2 in `rooms.test.ts`, 9 in `session.test.ts`, 1 in
  `App.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 9 Dateien.
- Entscheide von mir: «Leer» ist ein leerer Text (`''`), nicht `null`, damit «nicht angemeldet» im Code einfach
  `getSenderName() === ''` heisst. `getOpenRoomId()` prüft nicht, ob der gespeicherte Raum in der Liste vorkommt (stand
  nicht im Auftrag, heute schreibt nur die Seite selbst eine UUID aus der Liste). Die Schlüssel stehen als Konstanten
  oben in `session.ts`.
- Die `senderId` liegt im `sessionStorage` des Tabs. Ein Neuladen behält sie, ein neuer Tab bekommt eine neue. Wäre sie
  immer gleich, hätte man bei zwei Fenstern nicht zwei verschiedene «Konten» und würde Nachrichten nur an sich selbst
  schicken (S3).
- Das `sessionStorage.clear()` mitten im Test bildet einen frisch geöffneten Tab nach, zum Beispiel einen zweiten Tab
  oder einen geschlossenen und neu geöffneten.
- Die Raumliste steht fest im Code der Seite, weil die Datenbank keine Räume kennt, nur ihre UUIDs. Die Namen stehen
  allein in `rooms.ts`, ohne neue Tabelle und ohne weiteren Aufruf.

---

## Schritt 9: Nachrichtenliste ohne Doppelte

**Ziel:** `messageStore.ts` mit der Liste und dem `Set` der `id`. `addMessage` ist die **eine** Funktion, durch die
jede Nachricht in die Liste muss, und meldet zurück, ob die Nachricht neu war. `rebuildMessages` baut Liste und `Set`
aus dem Verlauf und den Nachrichten «seit dem Verbinden» neu auf (Spezifikation 5.2). Hier steht der Pflichttest zur
Neuverbindung.

**Warum an dieser Stelle:** Das ist der heikelste Teil der Seite: nichts doppelt, Reihenfolge ohne Sortieren. Er hängt
weder an React noch am Netz und lässt sich darum mit reinen Tests festnageln, **bevor** ihn Stream und Verlauf benutzen.
Die Prüfung über die `id` steht an einer einzigen Stelle, und das Extra «blinkender Tab» (Schritt 19) baut später auf
deren Rückgabewert auf.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.2 und 5.2 bis 5.5). Schreibe zuerst
> `messageStore.test.ts`. Der Test mit dem Titel **`shows no message twice after reconnecting`** (genau dieser Titel, damit er in der
> Ausgabe von `--reporter=verbose` zu finden ist) bildet den Fall aus 7.9 nach: Die Liste hat schon Nachrichten. Nach einer Neuverbindung kommen Nachrichten «seit dem Verbinden» und ein Verlauf,
> die sich mit der Liste und untereinander überschneiden. Danach steht jede `id` **genau einmal** da, in der Reihenfolge
> Verlauf, dann «seit dem Verbinden». Weitere Tests: `addMessage` meldet `true` für eine neue und `false` für eine
> bekannte `id`. Dieselbe Nachricht mit anderem `sentAt` (neun statt sechs Nachkommastellen, siehe 2.2) gilt als
> dieselbe. Die Liste behält die Reihenfolge des Eintreffens und sortiert nie nach `sentAt`. Eine Nachricht, die schon
> im Verlauf steht, kommt aus «seit dem Verbinden» nicht noch einmal dazu. Zeig mir die fehlschlagenden Tests. Dann
> schreibe `messageStore.ts` ohne React: nur Daten und Funktionen. Nichts committen.

**Test:** `messageStore.test.ts` (neu), darunter der **Pflichttest zur Neuverbindung** (S5).
`docker build --target test --progress=plain web-ui`, **zuerst rot**, dann grün, dazu `scripts/check-code-rules.sh web-ui`.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, `messageStore.test.ts` scheiterte mit `Failed to resolve import
  "./messageStore"`, die 12 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 20 Tests bestanden. Der Pflichttest steht in der Ausgabe mit dem
  verlangten Titel `messageStore > shows no message twice after reconnecting`. `scripts/check-code-rules.sh web-ui`
  sechs `PASS` bei 11 Dateien.
- Gegenprobe: Die `id`-Prüfung in `addMessage` kurz ausgebaut (`if (false && isKnown)`), dann scheiterten 4 Tests,
  darunter der Pflichttest (`4 failed | 16 passed`). Die Datei wurde danach unverändert wiederhergestellt (`cmp`).
  Damit ist gemessen, dass der Pflichttest die `id`-Prüfung wirklich testet.
- Entscheide von mir: `ChatMessage` und `MessageStore` stehen in `messageStore.ts` (die Dateiliste aus 3.3 hat keine
  Typdatei). Der Store ist ein einfaches Objekt mit `messages` und `knownIds`, `addMessage` verändert es direkt. Wie
  React daraus eine Anzeige macht, entscheidet sich in den Schritten 11 bis 16. `rebuildMessages` ersetzt die alte
  Liste, darum fehlt im Pflichttest die Nachricht `a`, die nur in der alten Liste stand (Spezifikation 5.2 und 5.5).
  Beide Teile des Neuaufbaus gehen durch `addMessage`, die `id`-Prüfung steht an genau einer Stelle.
- Nicht gemessen: Wie sich der Store im echten Browser mit React verhält (ab Schritt 11).
- Dieselbe Nachricht kann zwei verschiedene `sentAt` haben (neun Nachkommastellen im Stream, sechs im Verlauf), aber an
  der `id` erkennt man sicher, dass es dieselbe ist.
- Der Verlauf wird neu aufgebaut und nicht unten angehängt, weil sonst ältere Nachrichten unter neueren stehen könnten.
- Die `id`-Prüfung steht nur in `addMessage`, um Fehler, Vergessen und Inkonsistenzen zu vermeiden.

---

## Schritt 10: Aufrufe an den Server

**Ziel:** `api.ts` mit `sendMessage` (Spezifikation 2.3) und `fetchHistory` (2.5). Beide entscheiden bei einem Fehler
**nur nach dem Statuscode**.

**Warum an dieser Stelle:** Die Seite hat nur diese zwei Aufrufe mit `fetch`. Die Zuordnung von Statuscode zu Meldung
(A oder B, C) ist eine klare Tabelle und lässt sich ohne Server testen, indem `fetch` ersetzt wird. S7 hängt daran: Jeder
Fehler ausser `400` muss zu Meldung B führen.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.3, 2.5 und 2.7). Schreibe zuerst `api.test.ts`
> mit einem ersetzten `fetch`: `sendMessage` schickt `POST /api/messages` mit `Content-Type: application/json` und
> **genau** den vier Feldern `roomId`, `senderId`, `senderName`, `content` (kein `id`, kein `sentAt`). Das Ergebnis
> unterscheidet `202` (angenommen), `400` (abgelehnt) und jeden anderen Fall, auch `502`, `503`, `504`, `500` und eine
> Verbindung ohne Antwort (`fetch` wirft). Der Body einer Fehlerantwort wird nicht gelesen. `fetchHistory` ruft
> `GET /api/messages?roomId=…&limit=50` auf und gibt bei `200` das Array zurück, bei jedem anderen Status und bei einem
> Netzfehler einen Fehler. Zeig mir die fehlschlagenden Tests. Dann schreibe `api.ts` mit relativen Pfaden (`/api/…`,
> ohne Host und ohne Port). Nichts committen.

**Test:** `api.test.ts` (neu), `docker build --target test --progress=plain web-ui`. **Zuerst rot**, dann grün.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, `api.test.ts` scheiterte mit `Failed to resolve import "./api"`,
  die 20 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 32 Tests bestanden (12 neue in `api.test.ts`),
  `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 13 Dateien. Geprüft ist: `POST /api/messages` mit
  `Content-Type: application/json` und genau den vier Feldern, `202` gibt `accepted`, `400` gibt `rejected`, jeder
  andere Status (200, 404, 500, 502, 503, 504) und ein Netzfehler geben `failed`, der Body einer Fehlerantwort wird
  nicht gelesen, `fetchHistory` ruft `GET /api/messages?roomId=...&limit=50` auf, gibt bei `200` das Array zurück (auch
  `[]`) und wirft bei jedem anderen Status und bei einem Netzfehler.
- Entscheide von mir: `sendMessage` gibt `'accepted'`, `'rejected'` oder `'failed'` zurück statt der Zahl, damit der
  Bildschirm nur zwischen Meldung A, B und «gut» unterscheiden muss. Nur `202` zählt als angenommen (ein `200` oder
  `201` wäre `failed`). `fetchHistory` verlangt genau `200`. Der Fehlertext im `throw` ist englisch.
- Nicht gemessen: ein echter Aufruf gegen das laufende Gateway. Die Tests benutzen einen nachgebauten `fetch`, der echte
  Weg über `/api/messages` wurde in Schritt 7 mit `curl` gemessen.
- Für den Menschen ist es egal, welcher Fehler es war, er muss nur sehen, dass das Senden fehlgeschlagen ist. Darum
  kennen die Bildschirme nur die drei Ergebnisse, und die Zuordnung der Statuscodes steht allein in `api.ts`.
- Der Body wird bei einem Fehler nicht gelesen, weil der Statuscode das Nötigste schon sagt. Sonst bräuchte man für
  jede Art von Body eigenen Code.
- Die Pfade sind relativ (`/api/messages`), weil sonst extra andere Adressen erlaubt werden müssten, und weil der Browser
  die Anfrage automatisch dorthin schickt, woher die Seite kam.

---

## Schritt 11: Raum laden, Stream, Neuverbinden

**Ziel:** `roomConnection.ts` setzt den Ablauf «Raum laden» aus Spezifikation 5.2 um: alten Stream schliessen, Stream
öffnen, bei `onopen` eine Sekunde warten, Verlauf holen, Liste neu aufbauen. Bei jedem Fehler des Streams wird er
geschlossen und nach 2 Sekunden ein neuer geöffnet, ohne `Last-Event-ID`. Antworten aus einem alten Raum werden
verworfen.

**Warum an dieser Stelle:** Hier steckt das Verhalten für S2, S4 und S5. Es hängt nur an `EventSource`, Zeit und den
beiden Bausteinen aus Schritt 9 und 10, nicht an React. Mit einem nachgebauten `EventSource` und angehaltener Uhr lässt
sich jeder Fall prüfen, ohne dass ein Server oder echte Sekunden nötig sind.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.4, 4.3, 5.2, 5.4 und 5.5). Schreibe zuerst
> `roomConnection.test.ts` mit einem nachgebauten `EventSource` und angehaltener Uhr (`vi.useFakeTimers`): Beim Öffnen
> eines Raums wird `/api/stream?roomId=…` geöffnet und ein zuvor offener Stream geschlossen. Der Verlauf wird erst
> **1 Sekunde nach `onopen`** geholt, nicht früher. Nachrichten, die schon vor dem Verlauf über den Stream kommen, werden
> sofort gemeldet und für «seit dem Verbinden» gemerkt. Danach ist die Liste neu aufgebaut: Verlauf, dann «seit dem
> Verbinden», jede `id` einmal. Bei `onerror` wird der Stream **geschlossen**, die Seite meldet «Verbindung weg» und
> öffnet nach **2 Sekunden** einen **neuen** `EventSource` (die URL hat keinen Parameter `Last-Event-ID`, es gibt keinen
> Header dafür). Misslingt das, versucht sie es alle 2 Sekunden weiter. Steht der neue Stream, meldet die Seite «verbunden» und
> holt den Verlauf **neu**. Kommt die Antwort des Verlaufs für einen Raum, der nicht mehr offen ist, wird sie verworfen. Ein
> Fehler im Verlauf meldet «Verlauf fehlgeschlagen», lässt den Stream aber offen. Zeig mir die fehlschlagenden Tests.
> Dann schreibe `roomConnection.ts` ohne React, mit `messageStore.ts` und `api.ts` aus den Schritten 9 und 10. Nichts
> committen.

**Test:** `roomConnection.test.ts` (neu), `docker build --target test --progress=plain web-ui`. **Zuerst rot**, dann grün.
Die Tests zu den 2 Sekunden und der 1 Sekunde laufen mit angehaltener Uhr, nicht mit echtem Warten.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, `roomConnection.test.ts` scheiterte mit `Failed to resolve import
  "./roomConnection"`, die 32 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 45 Tests bestanden (13 neue), `scripts/check-code-rules.sh web-ui`
  sechs `PASS` bei 15 Dateien. Mit nachgebautem `EventSource` und angehaltener Uhr ist geprüft: Stream
  `/api/stream?roomId=...` wird geöffnet, ein vorher offener geschlossen, die Liste beim Raumwechsel geleert. Verlauf
  erst 1 Sekunde nach `onopen` (nach 999 ms kein Aufruf, nach 1000 ms einer). Live-Nachrichten erscheinen sofort, nach
  dem Verlauf steht die Liste neu da (Verlauf, dann «seit dem Verbinden», jede `id` einmal). Bei `onerror` wird der
  Stream geschlossen, «Verbindung weg» gemeldet und nach 2 Sekunden ein neuer `EventSource` ohne `Last-Event-ID`
  geöffnet, danach alle 2 Sekunden weiter. Nach dem Neuverbinden gibt es «verbunden» und einen neuen Verlauf. Eine
  späte Antwort für einen nicht mehr offenen Raum wird verworfen, ein Verlaufsfehler lässt den Stream offen, `close()`
  stoppt alles.
- Drei Gegenproben, je eine Schutzmassnahme ausgebaut, je genau ein Test rot, die Datei danach unverändert
  wiederhergestellt (`cmp`): Prüfung «gehört die Antwort noch zur Verbindung?» raus macht `discards a history answer
  for a room that is no longer open` rot. Wartezeit 0 statt 1000 ms macht `fetches the history 1 second after onopen
  and not earlier` rot. `stopStream()` bei `onerror` raus macht `closes the stream on onerror and reports the lost
  connection` rot.
- Entscheide von mir: Die Verbindung meldet dem Bildschirm über ein `RoomConnectionListener`-Objekt fünf Dinge (in Schritt 19 kam ein sechstes dazu)
  (`onMessagesChanged`, `onConnected`, `onConnectionLost`, `onHistoryLoaded`, `onHistoryFailed`) und kennt kein React.
  Der Zähler `generation` erkennt späte Antworten und Zeitgeber nach einem Raumwechsel oder Neuverbinden. `openRoom`
  leert die Liste und meldet das mit `onMessagesChanged`, zwei Tests setzen deshalb den Zähler des Spions zurück.
- Korrigiert nach der Regelprüfung (in meinem eigenen Test): Der Kommentar stand zwei Zeilen über einem Pfeil, und
  Funktionstypen als Eigenschaften der nachgebauten Klasse wurden als Funktionen gezählt. Jetzt stehen benannte Typen
  (`OpenHandler`, `MessageHandler`, `ErrorHandler`) und ein Kommentar direkt darüber.
- Nicht gemessen: ein echter `EventSource` im Browser und ein echter Neustart (Schritt 21). Dass ein `close()` das
  automatische Neuverbinden von Chrome wirklich verhindert, ist dokumentiert, aber nicht von mir gemessen.
- Der Stream wird bei `onerror` selbst geschlossen und neu geöffnet, weil der Browser sonst von selbst neu verbindet
  und dabei `Last-Event-ID` mitschickt. Kennt der Server die `id` nicht (zum Beispiel nach einem Neustart), antwortet er
  mit `409`, und die Seite bleibt in einer Schleife hängen. Ein neuer `EventSource` schickt den Header nicht.
- Der Stream wird vor dem Verlauf geöffnet, weil sonst eine Nachricht verloren gehen könnte, die genau dazwischen
  gesendet wird. Die Seite wartet nach `onopen` 1 Sekunde, weil der `chat-service` `onopen` meldet, bevor er den
  Stream für den Raum anmeldet. Holte die Seite den Verlauf sofort, könnte die Nachricht an beiden Stellen fehlen.
- `generation` ist ein Zähler, der bei jedem Neuanfang um eins grösser wird. Ohne ihn baute eine späte Antwort aus
  Raum A die Liste neu auf, nachdem die Person nach Raum B gewechselt hat, und in Raum B stünden Nachrichten aus A.

---

## Schritt 12: Anmeldung

**Ziel:** `App.tsx` und `components/LoginScreen.tsx` zeigen die Anmeldung (Spezifikation 4.1): Namensfeld und Knopf
«Anmelden». Der Name wird getrimmt, 1 bis 30 Zeichen, der Knopf ist gesperrt, solange er leer ist, die Eingabetaste wirkt
nur bei freiem Knopf. Danach zeigt die Seite den Chat. Steht schon ein `senderName` im `sessionStorage`, überspringt sie die
Anmeldung.

**Warum an dieser Stelle:** Der erste Bildschirm, den die Person sieht, und der einfachste: nur `session.ts` und
Eingabelogik. So ist das Zusammenspiel von Komponente, Test und CSS einmal an etwas Kleinem geklärt, bevor der grosse
Chat-Bildschirm kommt.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 4.1 und 2.6). Schreibe zuerst
> `LoginScreen.test.tsx` und `App.test.tsx`: Ein leerer Name und ein Name nur aus Leerzeichen sperren den Knopf und die
> Eingabetaste. Das Feld nimmt nicht mehr als 30 Zeichen an. Leerzeichen am Anfang und Ende werden abgeschnitten, bevor
> der Name gilt. Nach «Anmelden» steht `senderName` im `sessionStorage`, und die Seite zeigt den Chat. Steht schon ein
> `senderName` da, zeigt `App` direkt den Chat. Zeig mir die fehlschlagenden Tests. Dann schreibe die Komponenten und
> ein erstes `styles.css` für die Anmeldung. Für den Chat gibt es in diesem Schritt nur eine **leere** Komponente
> `ChatScreen.tsx` mit einem Satz Kommentar («wird in Schritt 16 gefüllt»). Nichts committen.

**Test:** `LoginScreen.test.tsx` und `App.test.tsx`, `docker build --target test --progress=plain web-ui`. **Zuerst rot**,
dann grün. Dazu `scripts/check-code-rules.sh web-ui`.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, `LoginScreen.test.tsx` scheiterte mit `Failed to resolve import
  "./LoginScreen"`, dazu 3 App-Tests mit «Unable to find a label with the text of: Dein Name:».
- Gemessen: `docker build --target test` Exit `0`, 55 Tests bestanden (8 neue in `LoginScreen.test.tsx`, 3 in
  `App.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 18 Dateien. Die Test-Stufe baut auch die Seite
  mit dem neuen `styles.css`. Geprüft ist: Knopf gesperrt bei leerem Namen und bei nur Leerzeichen, frei mit Namen, das
  Feld hat `maxlength="30"`, `'   Anna   '` wird zu `'Anna'`, die Eingabetaste (Formular absenden) bewirkt bei leerem
  Namen und bei Leerzeichen nichts, `App` zeigt zuerst die Anmeldung mit dem Titel, nach «Anmelden» steht `senderName`
  im `sessionStorage` und der Chat erscheint, bei gespeichertem Namen kommt der Chat direkt.
- Gegenprobe: Ohne die Prüfung `if (isNameEmpty) return` im Handler scheiterten die zwei Eingabetasten-Tests
  (`2 failed | 6 passed`), die Datei wurde danach unverändert wiederhergestellt (`cmp`).
- Zwei Fehler auf dem Weg, beide behoben: Ein Typfehler im Test (der Spion passte nicht zum Typ der Eigenschaft, jetzt
  der benannte Typ `LoginHandler`). Acht Tests fanden jedes Element mehrfach («Found multiple elements»), weil Vitest
  ohne `globals` die gerenderte Seite zwischen den Tests nicht aufräumt. Die Ursache wurde an der Fehlermeldung
  bestätigt, nicht nur vermutet. Behoben mit `afterEach(cleanup)` in `setupTests.ts`.
- Entscheide von mir: Die Eingabetaste wirkt über das Formular (`onSubmit`), der Test löst das Absenden direkt aus
  (`fireEvent.submit`), eine echte Taste wurde nicht simuliert. Die Handler sind benannte Funktionen
  (`handleNameChange`, `handleSubmit`) statt Pfeile in den Attributen, damit der Kommentar direkt darüber steht.
  `ChatScreen` ist ein leerer Platzhalter mit `data-testid="chat-screen"`. Zusatz ausserhalb des Auftrags: `autoFocus`
  auf dem Namensfeld.
- Nicht gemessen: Wie die Anmeldung im Browser aussieht und ob die Eingabetaste dort wirklich wirkt (Schritt 21). Die
  Farben in `styles.css` sind vorläufig.
- Der gesperrte Knopf schützt nicht vor der Eingabetaste, die schickt das Formular trotzdem ab. Die Prüfung im Handler
  sichert beide Wege.
- `LoginScreen` soll nur eine Sache tun: den Namen entgegennehmen und prüfen. `App` speichert ihn und ist die einzige
  Stelle, die zwischen Anmeldung und Chat umschaltet. So lässt sich `LoginScreen` auch allein testen.
- Nach den Tests blieben die gerenderten Anmeldungen im Dokument, darum fand die Suche mehrere Elemente statt eines.
  `afterEach(cleanup)` räumt nach jedem Test alles weg, so beginnt jeder Test mit einem leeren Dokument.

---

## Schritt 13: Eine Nachricht anzeigen

**Ziel:** `formatTime.ts` und `components/MessageBubble.tsx` (Spezifikation 4.2 und 5.6). Die Kopfzeile zeigt
`senderName · Uhrzeit`. Die Uhrzeit ist `14:52` für heute und `16.12. 14:52` für einen früheren Tag. Eigene Nachrichten
stehen rechts, die Blase blau (`#0a4682`) mit weisser Schrift, fremde links, grau (`#818589`) mit schwarzer Schrift. Fremder
Text ist immer Text. Hier steht der Pflichttest zu fremdem Text.

**Warum an dieser Stelle:** An einer einzelnen Nachricht wird S6 gewonnen oder verloren. Sie hängt noch nicht an Stream,
Liste und Eingabe. Wird sie früh und mit einem Test festgenagelt, kann kein späterer Schritt sie unbemerkt aufweichen.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 4.2, 5.6 und 7.6). Schreibe zuerst die Tests. Der Test
> mit dem Titel **`shows foreign text as plain text`** (genau dieser Titel) rendert eine Nachricht, deren `content` **und**
> `senderName` `<img src=x onerror=alert(1)>` sind: Der Text steht wörtlich da, und es gibt kein `img`-Element
> (`container.querySelector('img')` ist `null`). Weitere Tests: `formatTime` gibt `14:52` für heute und `16.12. 14:52` für
> einen früheren Tag, in der Ortszeit mit 24 Stunden. Eine Nachricht mit der eigenen `senderId` bekommt die Klasse für
> «eigen» (rechts, blau), jede andere die für «fremd» (links, grau). Die Kopfzeile zeigt `senderName · Uhrzeit`. Zeig mir die
> fehlschlagenden Tests. Dann schreibe `formatTime.ts` und `MessageBubble.tsx` und ergänze `styles.css`: die Farben mit den
> Hex-Werten aus 4.2 und `overflow-wrap: anywhere` an der Blase (5.6). Setze den Text immer in `{}`, niemals als HTML.
> Nichts committen.

**Test:** `formatTime.test.ts` und `MessageBubble.test.tsx`, `docker build --target test --progress=plain web-ui`.
**Zuerst rot**, dann grün, mit dem **Pflichttest zu fremdem Text** (S6). Dazu `scripts/check-code-rules.sh web-ui`, vor
allem das Fehlen von `dangerouslySetInnerHTML`.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, beide Importe fehlten (`Failed to resolve import "./formatTime"`
  und `"./MessageBubble"`), die 55 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 68 Tests bestanden (7 in `formatTime.test.ts`, 6 in
  `MessageBubble.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 22 Dateien. Geprüft ist:
  `formatTime` gibt `14:52` für heute und `16.12. 14:52` für einen früheren Tag, mit führenden Nullen
  (`05.01. 09:05`), in 24 Stunden, `00:01` heute bleibt heute, `23:59` gestern ist ein früherer Tag, Nachkommastellen
  im Zeitstempel ändern nichts. Pflichttest `shows foreign text as plain text` (S6): `content` und `senderName` sind
  `<img src=x onerror=alert(1)>`, der Text steht wörtlich da, `container.querySelector('img')` ist `null`, die
  Kopfzeile zeigt `<img src=x onerror=alert(1)> · 14:52`. Die Kopfzeile zeigt `Anna · 14:52`, mit früherem Datum
  `Anna · 16.12. 14:52`. Mit der eigenen `senderId` bekommt die Nachricht die Klasse `message-own`, jede andere
  `message-foreign`.
- Gegenprobe: Den Inhalt mit `dangerouslySetInnerHTML` als HTML eingesetzt, dann wurde der Pflichttest rot
  (`1 failed | 5 passed`), und die Regelprüfung meldete die Zeile. Es gibt also zwei unabhängige Sicherungen. Die Datei
  wurde danach unverändert wiederhergestellt (`cmp`).
- Entscheide von mir: Die Tests schreiben die Uhrzeit in der Ortszeit vor und erwarten sie in der Ortszeit zurück, und
  `formatTime(sentAt, now)` bekommt «jetzt» als zweiten Parameter, damit die Tests nicht von der Zeitzone des Rechners
  und vom Tag abhängen. Im Betrieb gilt die aktuelle Zeit. Die Kopfzeile ist ein einziger Text in einem `{}`. Das
  `min-width: 0` am Chatbereich kommt erst mit dem Chat-Bildschirm (Schritt 16).
- Korrigiert nach der Regelprüfung: In meinem eigenen Kommentar stand das Wort `dangerouslySetInnerHTML`, und die
  Prüfung schlug an. Der Kommentar ist umformuliert.
- Nicht gemessen: Wie die Blasen im Browser aussehen und ob das lange Wort wirklich umbricht (S6, Schritt 21). Die
  Kontraste (9,5:1 und 5,7:1) stehen in der Spezifikation, ich habe sie nicht nachgerechnet. Die Anzeige in einer
  anderen Zeitzone als der des Docker-Containers ist nicht gemessen.
- React macht aus Text in `{}` einen Textknoten, darum wird er nie als HTML eingesetzt. Käme HTML durch, könnte ein
  Angreifer jeden Leser gleichzeitig treffen, zum Beispiel dessen `sessionStorage` holen und sich als jemand anderer
  ausgeben. Weil die Nachricht in der Datenbank steht, trifft es auch alle, die den Raum später öffnen.
- Der Test prüft auch `senderName` mit dem Angriffstext, damit niemand andere über seinen Namen angreifen kann: Auch
  den Namen tippt ein anderer Benutzer ein.
- `formatTime` bekommt «jetzt» als zweiten Parameter, damit die Tests immer grün sind. Mit der echten Uhr wäre ein Test
  heute richtig und morgen rot.

---

## Schritt 14: Nachrichtenliste und Scrollen

**Ziel:** `components/MessageList.tsx` zeigt die Nachrichten in der Reihenfolge, in der sie kommen, die älteste oben
(Spezifikation 4.2). Eine reine Funktion `isNearBottom` sagt, ob die Liste höchstens 50 Pixel vom unteren Rand entfernt
ist. Kommt eine Nachricht und die Liste ist unten, scrollt sie mit, hat die Person hochgescrollt, bleibt sie stehen.

**Warum an dieser Stelle:** Die Liste ist die zweite Hälfte der Anzeige und baut auf der einzelnen Nachricht aus Schritt 13
auf. Das Scrollen ist von der Anzeige getrennt, weil sich in jsdom nur die reine Funktion prüfen lässt (es gibt dort kein
Layout). Das eigentliche Scrollen prüft der Handgriff im Browser (7.3, 7.6).

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitt 4.2, «Scrollen»). Schreibe zuerst `MessageList.test.tsx`
> und den Test für `isNearBottom`: Die Liste zeigt die Nachrichten in der Reihenfolge, in der sie übergeben werden, und
> sortiert nie nach `sentAt`. `isNearBottom` ist bei genau 50 Pixel Abstand wahr, bei 51 falsch. Zeig mir die
> fehlschlagenden Tests. Dann schreibe `MessageList.tsx` mit `MessageBubble`: Kommt eine neue Nachricht dazu und
> `isNearBottom` ist wahr, scrollt die Liste nach unten, sonst nicht. Die Liste hat einen Weg, damit der Chat-Bildschirm sie
> nach dem Laden des Verlaufs ganz nach unten springen lässt (angeschlossen in Schritt 16). Nichts committen.

**Test:** `MessageList.test.tsx`, `docker build --target test --progress=plain web-ui`. **Zuerst rot**, dann grün.
Dazu `scripts/check-code-rules.sh web-ui`.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, beide Importe fehlten (`Failed to resolve import
  "./isNearBottom"` und `"./MessageList"`), die 68 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 79 Tests bestanden (5 in `isNearBottom.test.ts`, 6 in
  `MessageList.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 26 Dateien. Geprüft ist:
  `isNearBottom` ist bei 0 Pixel Abstand wahr, bei genau 50 wahr, bei 51 falsch, ganz oben falsch und wahr, wenn alles
  ins Fenster passt. Die Liste zeigt die Nachrichten in der übergebenen Reihenfolge und sortiert nie nach `sentAt`
  (Test mit einer neueren Nachricht vor einer älteren). Unten und neue Nachricht: `scrollTop` wird auf `scrollHeight`
  gesetzt. Weiter oben: bleibt stehen. Der Zähler `jumpToBottomCount` springt auch von oben ganz nach unten.
- Drei Gegenproben, je eine Sicherung ausgebaut, je genau ein Test rot, die Dateien danach unverändert
  wiederhergestellt (`cmp`): Immer mitscrollen macht `stays where it is when the person has scrolled up` rot. Grenze
  51 statt 50 macht `is false at 51 pixels from the bottom` rot. Nach `sentAt` sortieren macht `never sorts by sentAt`
  rot.
- Abweichung vom Plan: Der Plan sagt, in jsdom lasse sich nur die reine Funktion prüfen. Zusätzlich ist das Scrollen
  der Liste geprüft, indem der Test für das Element feste Werte für `scrollTop`, `clientHeight` und `scrollHeight`
  vorgibt (`fakeLayout`). Das prüft die Logik der Liste, aber nicht echtes Scrollen.
- Entscheide von mir: «War unten» merkt sich die Liste bei jedem Scrollen in `wasAtBottom`. Der Weg zum Springen ist
  ein Zähler `jumpToBottomCount` als Eigenschaft, der Chat-Bildschirm erhöht ihn nach dem Laden des Verlaufs
  (Schritt 16). Die Bubbles entstehen in einer `for`-Schleife statt mit `.map`.
- Korrigiert nach der Regelprüfung: Die `get`/`set`-Pfeile im Test hatten keinen Kommentar direkt darüber, jetzt sind
  es benannte Funktionen mit Kommentar.
- Nicht gemessen: Echtes Scrollen im Browser (Schritt 21, 7.3 und 7.6), der Zeitpunkt des Springens beim Laden, das
  Verhalten, wenn die Person genau beim Eintreffen einer Nachricht scrollt, und ob `useEffect` im echten Browser vor
  dem Zeichnen läuft (ein kurzes Flackern wäre möglich).
- Die Liste merkt sich bei jedem Scrollen, ob sie unten ist, weil React die neue Nachricht zuerst zeichnet und die
  Liste danach schon länger ist. Würde sie erst dann fragen, wäre der Abstand grösser als 50 Pixel, und sie scrollte
  nicht mit. Jakubs Antwort war richtig in der Richtung («würde nicht mitscrollen»), der Grund mit dem Zeitpunkt kam
  von mir.
- Sortiert wird nie: Der Verlauf kommt schon chronologisch, der Stream hängt unten an. Die `sentAt` haben im Stream
  neun und im Verlauf sechs Nachkommastellen, ein Sortieren danach wäre nicht sicher.
- `isNearBottom` ist eine reine Funktion in einer eigenen Datei, weil sie nur Zahlen braucht und kein echtes
  UI-Element. Der zweite Teil, was die Gegenprobe mit 51 zeigt (der Test prüft die Grenze wirklich), kam von mir.
---

## Schritt 15: Eingabe und Senden

**Ziel:** `components/MessageInput.tsx` und `components/Notice.tsx` (Spezifikation 4.2, 2.3 und 2.7). Eingabefeld mit
Platzhalter, Knopf `->` und Eingabetaste, Zähler ab 1900 Zeichen, Sperre bei leerem Text, nur Leerzeichen, über 2000 Zeichen
und während des Sendens. Nach `202` wird das Feld leer, bei Fehlern bleibt der Text stehen und die Meldung A oder B
erscheint.

**Warum an dieser Stelle:** Die Eingabe hat viele kleine Regeln, die sich allein mit `api.ts` aus Schritt 10 testen lassen.
S6 (2000 und leer) und S7 (Server gestoppt) werden hier geprägt. Die Meldungen A und B hängen an nichts anderem.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.3, 2.7, 4.2, 5.6 und 5.7). Schreibe zuerst
> `MessageInput.test.tsx` mit einem ersetzten `sendMessage`: Der Knopf ist gesperrt bei leerem Text, bei nur Leerzeichen
> und bei mehr als 2000 Zeichen, bei genau 2000 ist er frei. Die Eingabetaste sendet in denselben Fällen nicht. Unter
> 1900 Zeichen gibt es keinen Zähler, ab 1900 steht `1900 / 2000` da, über 2000 ist er rot. Gesendet wird der Text ohne
> Leerzeichen am Anfang und am Ende. Während des Sendens ist der Knopf gesperrt, ein zweiter Klick sendet nichts. Bei `202`
> wird das Feld leer und die Meldung A oder B verschwindet. Bei `400` steht Meldung A über dem Feld, der Text bleibt. Bei
> jedem anderen Ergebnis steht Meldung B da, der Text bleibt, der Knopf ist wieder frei. Meldung B bleibt bis zum nächsten
> `202` stehen. Die Texte der Meldungen kommen **wörtlich** aus 2.7. Zeig mir die fehlschlagenden Tests. Dann schreibe
> `MessageInput.tsx` und `Notice.tsx`. Nichts committen.

**Test:** `MessageInput.test.tsx` und `Notice.test.tsx` (neu), `docker build --target test --progress=plain web-ui`.
**Zuerst rot**, dann grün.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, beide Importe fehlten (`Failed to resolve import
  "./MessageInput"` und `"./Notice"`), die 79 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 100 Tests bestanden (2 in `Notice.test.tsx`, 19 in
  `MessageInput.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 30 Dateien. Geprüft ist: Der Knopf
  ist gesperrt bei leerem Text, nur Leerzeichen und 2001 Zeichen, frei bei genau 2000, die Eingabetaste sendet in
  denselben Fällen nichts. Unter 1900 Zeichen kein Zähler, ab 1900 `1900 / 2000`, gezählt wird der getrimmte Text,
  über 2000 bekommt der Zähler die Klasse `counter-over`. Gesendet wird der getrimmte Text mit `roomId`, `senderId` und
  `senderName`. Während des Sendens ist der Knopf gesperrt und ein zweites Absenden sendet nichts (`sendMessage` genau
  einmal). Bei 202 wird das Feld leer. Bei 400 steht Meldung A, bei jedem anderen Fehler Meldung B, jeweils mit dem
  wörtlichen Text aus 2.7, der Text bleibt und der Knopf ist wieder frei. A und B bleiben beim Weitertippen stehen und
  verschwinden erst beim nächsten 202.
- Vier Gegenproben, je eine Sicherung ausgebaut, die Datei danach unverändert wiederhergestellt (`cmp`): Prüfung im
  Handler raus macht 4 Tests rot (die drei Eingabetasten-Tests und das doppelte Absenden). Text immer leeren macht
  3 Tests rot (A, B, A verschwindet). Grenze 2001 statt 2000 macht 5 Tests rot. Knopf beim Senden nicht sperren macht
  `locks the button while sending and sends only once` rot.
- Entscheide von mir: Die Meldungen A und B stehen als Konstanten in `MessageInput.tsx`, C bis F kommen erst in
  Schritt 16 (keine Vorrats-Abstraktion). Die Tests schreiben die Texte wörtlich aus der Spezifikation hin und
  übernehmen sie nicht aus dem Code. `MessageInput` zeigt die Meldung selbst über dem Feld, der Chat-Bildschirm muss
  sich nicht um A und B kümmern. Das Feld ist einzeilig im Formular, die Eingabetaste schickt es ab. Zusatz
  ausserhalb des Auftrags: `Notice` hat `role="alert"`.
- Nicht gemessen: Wie es im Browser aussieht und ob die Eingabetaste dort wirklich sendet, der echte Ausfall (S7,
  Schritt 21) und eine Nachricht mit 2000 Zeichen ohne Leerzeichen durch den ganzen Stack (S6, Schritt 21). Dass der
  Knopf beim Senden gesperrt ist, ist nur in der Testumgebung gemessen.
- Der Text wird nur bei 202 geleert, weil nur dann sicher ist, dass der Server die Nachricht hat. Bei allen anderen
  Ergebnissen ist es nicht sicher, und die Nachricht geht nicht verloren, sondern die Person kann sie noch einmal
  senden. Kleine Präzisierung von mir: Bei 504 oder keiner Antwort könnte die Nachricht den Server erreicht haben, nur
  die Antwort fehlt. Darum sagt die Spezifikation «nur bei 202 ist sicher», nicht «sonst ist sie nie angekommen».
- Der Knopf ist beim Senden gesperrt, damit dieselbe Nachricht nicht aus Versehen zweimal gesendet wird. Die Sperre
  des Knopfes gilt nicht für die Eingabetaste, darum steht die Prüfung auch im Handler. Der Test schützt beide Wege.
- Die Tests schreiben die Meldungstexte wörtlich hin: Sonst wüsste man nicht genau, was der Fehler war, und ein
  Tippfehler im Code fiele nicht auf. Ergänzung von mir: Mit dem Text aus der Spezifikation prüft der Test, ob der Code
  der Spezifikation entspricht, statt nur sich selbst.

---

## Schritt 16: Chat-Bildschirm

**Ziel:** `components/ChatScreen.tsx` setzt alles für **einen** Raum zusammen: Kopf mit `#` und Raumname, die
Nachrichtenliste, die Eingabe und die Meldungen C, D, E und F an den Stellen aus 4.2 und 4.3. Er benutzt `roomConnection.ts`
und `messageStore.ts`. Ein Raum wird geöffnet, der Raumwechsel kommt erst in Schritt 17.

**Warum an dieser Stelle:** Jetzt sind alle Bausteine da. Ein einziger Raum reicht, um S2, S5 und S7 zu prüfen. Den
Raumwechsel getrennt davon zu bauen, hält diesen Schritt klein genug, um ihn zu lesen.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 2.7, 4.2, 4.3, 5.2, 5.5 und 5.7). Schreibe zuerst
> `ChatScreen.test.tsx` mit einem nachgebauten `roomConnection`: Solange der Verlauf nicht da ist, steht Meldung E in der
> Nachrichtenliste, und Eingabe und Senden gehen schon. Ist der Verlauf leer und kam noch keine Nachricht, steht Meldung F
> da, mit der ersten Nachricht verschwindet sie. Ein Fehler im Verlauf zeigt Meldung C oben, der Stream bleibt offen. Meldet
> der Stream einen Fehler, zeigt die Seite Meldung D oben und die Nachrichten bleiben stehen. Steht der Stream wieder, ist D
> weg, und der Verlauf wird neu geholt, **ohne** dass die alte Liste bis dahin verschwindet. Eigene Nachrichten (gleiche
> `senderId`) und fremde sehen verschieden aus. Beim Senden kommt die eigene Nachricht **erst**, wenn sie über den Stream
> kommt, nicht schon beim `202`. Zeig mir die fehlschlagenden Tests. Dann schreibe `ChatScreen.tsx` und ersetze die leere
> Komponente aus Schritt 12. Lege den Chatbereich rechts (5/6 der Breite) mit `min-width: 0` an (5.6). Der Raum ist
> vorerst der aus `lastRoomId` oder der erste der Liste. Nichts committen.

**Test:** `ChatScreen.test.tsx` (neu), `docker build --target test --progress=plain web-ui`. **Zuerst rot**, dann grün.
Danach der Stack: `docker compose up -d --build`, im Browser `http://localhost:8080`, Namen eingeben. Ein Raum mit
den drei `curl`-Nachrichten aus 7.2 zeigt «Erste», «Zweite», «Dritte».

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, gegen den leeren Platzhalter scheiterten alle 16 neuen Tests, die
  100 bisherigen blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 116 Tests bestanden (16 neue in `ChatScreen.test.tsx`),
  `scripts/check-code-rules.sh web-ui` sechs `PASS`. Mit nachgebauter Verbindung geprüft: Der Raum wird beim Start
  geöffnet und beim Verlassen geschlossen, der Kopf zeigt `# Allgemein`, links stehen `Gadu Chat` und der eigene Name.
  Meldung E steht, bis der Verlauf da ist, und Eingabe und Senden gehen schon. Meldung F steht bei leerem Verlauf und
  verschwindet mit der ersten Nachricht. Meldung C bei Verlaufsfehler (E weg, F nicht dabei), weg beim nächsten Erfolg.
  Meldung D bei Verbindungsverlust, die Nachrichten bleiben stehen, weg bei `onConnected`. Nach dem Neuverbinden bleibt
  die alte Liste ohne Meldung E stehen. Eigene und fremde Nachrichten haben verschiedene Klassen, die eigene Nachricht
  erscheint erst über den Stream, nicht beim 202. Gesendet wird mit dem offenen Raum, der eigenen `senderId` und dem
  Namen.
- Vier Gegenproben, je eine Sicherung ausgebaut, je genau ein Test rot, die Datei danach unverändert wiederhergestellt
  (`cmp`): E auch nach Neuverbinden, F auch bei Verlaufsfehler, Verbindung beim Verlassen nicht schliessen, D bei
  `onConnected` nicht entfernen.
- Echter Stack (wie im Plan verlangt): `docker compose up -d --build web-ui`, im Browser unter `localhost:8080`. Der
  Verlauf von «Allgemein» steht da, die älteste Nachricht oben, die Uhrzeit in Ortszeit (`01:35` für `00:35Z`), Layout
  etwa 1/6 und 5/6. Eine eigene Nachricht über die Eingabetaste erscheint rechts in Blau, das Feld wird leer. Eine
  fremde Nachricht per `curl` mit `<img src=x onerror=alert(1)>` und einem 120 Zeichen langen Wort erscheint live links
  in Grau, der HTML-Text steht wörtlich da (`img` in der Liste: 0), das Wort bricht um, `scrollWidth` gleich
  `clientWidth` (1024), die Liste steht ganz unten (Abstand 0). Das sind Stichproben, keine formale Abnahme.
- Entscheide von mir: Die Meldungstexte C bis F stehen als Konstanten in `ChatScreen.tsx`, die Tests schreiben sie
  wörtlich aus 2.7 hin. `ChatScreen` bekommt `roomId` und `senderName` als Eigenschaften (`App` übergibt
  `getOpenRoomId()`), damit Schritt 17 den Raum wechseln kann, und `App.test.tsx` ersetzt die Verbindung durch eine
  Attrappe. Der Sprung nach unten gilt nur beim ersten Verlauf (`hasJumped`), nicht bei einer Neuverbindung. Der
  Speicher ändert sich ausserhalb von React, darum zeichnet sich der Bildschirm über einen Zähler neu.
- Korrigiert nach der Regelprüfung: Die Funktion `disconnect` hatte keinen Kommentar direkt darüber.
- Nicht gemessen: Meldungen C, D und E im Browser (nur in der Testumgebung), der echte Neustart und Ausfall (S5, S7,
  Schritt 21), Raumliste und Raumwechsel (Schritt 17). Die Gegenprobe ohne `min-width: 0` fehlt, gemessen ist nur das
  Ergebnis mit der Angabe. Beim Testen wurden zwei Nachrichten (Jake, Ben) in die lokale Datenbank gesendet.
- Die eigene Nachricht erscheint erst über den Stream, weil sie dort ihre echte `id` vom Server bekommt, dadurch wird
  sie nur einmal sauber geladen und es entstehen keine doppelten Einträge. Ergänzung von mir: Beim 202 steht sie noch
  nicht in der Datenbank, und die Seite hat weder `id` noch `sentAt`. Die eigene Nachricht käme ausserdem noch einmal
  über den Stream zurück.
- Die alte Liste bleibt nach einem Neuverbinden stehen, bis der neue Verlauf geladen ist, damit der Chat bei kurzen
  Unterbrüchen nicht flackert und man die Leseposition nicht verliert.
- `min-width: 0` erlaubt dem Chatbereich, schmal zu bleiben, damit ein extrem langes Wort sauber umbricht, statt das
  ganze Layout in die Breite zu ziehen.

---

## Schritt 17: Raumliste und Raumwechsel

**Ziel:** `components/RoomList.tsx` zeigt oben den Namen der App und den eigenen Namen und darunter die 8 Räume, der offene
ist hervorgehoben. Ein Klick wechselt den Raum **ohne Neuladen**: Der alte Stream wird geschlossen, Liste und `Set` werden
geleert, `lastRoomId` gespeichert und der neue Raum mit dem Ablauf «Raum laden» geöffnet (Spezifikation 5.4).

**Warum an dieser Stelle:** S4 ist der Grund für diesen Schritt. Er ist klein, weil `ChatScreen` und `roomConnection` den
Ablauf schon beherrschen: Es kommt nur der Auslöser dazu. Der alte Stream muss zugehen, sonst sind bei Chrome nach ein
paar Wechseln alle 6 Verbindungen belegt.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 4.2, 5.2 und 5.4). Schreibe zuerst
> `RoomList.test.tsx` und ergänze `ChatScreen.test.tsx`: Die Raumliste zeigt 8 Räume in der Reihenfolge der festen Liste
> und hebt den offenen hervor. Ein Klick auf einen anderen Raum schliesst den alten Stream, leert Liste und `Set`,
> speichert `lastRoomId` im `sessionStorage` und öffnet den Stream des neuen Raums. Eine Antwort des Verlaufs für den
> alten Raum wird verworfen. Nachrichten des alten Raums erscheinen nicht im neuen. Zeig mir die fehlschlagenden Tests.
> Dann schreibe `RoomList.tsx` und binde sie in `ChatScreen.tsx` ein. Nichts committen.

**Test:** `RoomList.test.tsx` und `ChatScreen.test.tsx`, `docker build --target test --progress=plain web-ui`.
**Zuerst rot**, dann grün. Danach im Stack der Handgriff aus 7.4 mit Anna, Ben und Cleo.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, der Import `./RoomList` fehlte, dazu scheiterten 8 neue
  ChatScreen-Tests, die bisherigen 116 blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 128 Tests bestanden (4 in `RoomList.test.tsx`, 8 neue in
  `ChatScreen.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 34 Dateien. Geprüft ist: Die
  Raumliste zeigt die 8 Räume in der Reihenfolge der festen Liste, der offene hat `aria-current`, ein Klick meldet die
  UUID. Ein Klick auf einen anderen Raum schliesst die alte Verbindung (`close` einmal), öffnet den neuen Raum, zeigt
  `# Gaming` und speichert `lastRoomId`. Der neue Raum bekommt einen neuen, leeren Speicher (`messages` und `knownIds`
  leer), zeigt wieder Meldung E, Meldungen C und D vom alten Raum sind weg. Meldet die Verbindung des alten Raums nach
  dem Wechsel noch etwas, erscheint es nicht. Gesendet wird in den neuen Raum.
- Zwei Gegenproben, je eine Sicherung ausgebaut, die Datei danach unverändert wiederhergestellt (`cmp`): Ohne `key`
  am Chatbereich werden 3 Tests rot, ohne das Speichern von `lastRoomId` 1 Test.
- Echter Stack (`docker compose up -d --build web-ui`, im Browser): Beim Start steht «Allgemein» hervorgehoben, die
  8 Räume in der richtigen Reihenfolge. Klick auf «Gaming»: Kopf `# Gaming` und Meldung F. Eine Nachricht per `curl`
  in «Allgemein» erscheint in Gaming nicht, eine in «Gaming» erscheint live. Danach 16 Raumwechsel in Folge (mehr als
  Chromes 6 Verbindungen): Im Raum «Sport» liess sich danach noch senden, die Nachricht erschien rechts in Blau. Im Log
  des `chat-service` standen beim Senden `AsyncRequestNotUsableException`-Zeilen für Räume, die vorher besucht wurden:
  Die Seite hat die alten Verbindungen geschlossen, der Server merkt es erst beim nächsten Senden und räumt sie dann ab.
  Das sind Stichproben, keine formale Abnahme.
- Entscheide von mir: `RoomChat` (der bisherige Inhalt von `ChatScreen`, ohne Seitenleiste) bekommt den Raum als
  `key`. React wirft ihn beim Wechsel weg und baut einen neuen, der alte Stream wird geschlossen, und Speicher,
  Meldungen und Sprungzähler beginnen neu. Ein Klick-Handler für alle 8 Knöpfe, die UUID steht am Knopf
  (`data-room-id`).
- Korrigiert: Ich hatte zuerst eine Prüfung «Klick auf den offenen Raum tut nichts». Die Gegenprobe zeigte, dass der
  Test auch ohne sie grün bleibt, denn derselbe `key` baut nichts neu. Ich habe die Prüfung im Code gestrichen und den
  Kommentar angepasst. Der Test `does nothing when the open room is clicked again` blieb als Beschreibung des
  gewollten Verhaltens stehen. Er schützt aber nichts, denn er bleibt auch ohne die Prüfung grün.
- Abweichung vom Plan: Der Plan nennt den «Handgriff aus 7.4 mit Anna, Ben und Cleo». Gemacht ist er mit einem Tab und
  `curl`, nicht mit drei Fenstern.
- Nicht gemessen: Die drei Fenster aus 7.4, ob Chrome nach dem Wechsel wirklich nur eine Verbindung offen hat (gesehen
  sind nur geschlossene Verbindungen im Log), und der Text im Eingabefeld geht beim Raumwechsel verloren (Folge des
  Neuaufbaus, in der Spezifikation nicht geregelt).
- Der alte Stream muss zugehen, weil sonst weiter Nachrichten aus dem alten Raum ankämen. Ergänzung von mir: Der
  `chat-service` hielte die Verbindung in seiner Liste, und Chrome erlaubt bei HTTP/1.1 nur 6 Verbindungen pro Host und
  Port, dann könnte die Seite nichts mehr senden.
- `key={openRoomId}` sagt React, dass der Chatbereich ein anderer ist: Er verwirft den alten und baut den neuen. Ohne
  ihn müsste man alles von Hand leeren und zurücksetzen. Ergänzung von mir: Vergisst man eines, stehen im neuen Raum
  Reste des alten, die Gegenprobe zeigte es mit 3 roten Tests.
- Die Seite bewahrt keine Liste pro Raum auf: Beim Zurückkommen wäre sie veraltet und müsste trotzdem mit dem Verlauf
  abgeglichen werden. Den Verlauf neu zu holen kostet wenig und ist immer aktuell.

---

## Schritt 18: Extra Smileys

**Ziel:** `smileys.ts` mit `replaceSmileys` (Spezifikation 6.1). `:)` wird 🙂, `:D` wird 😀, `(y)` wird 👍. Ersetzt werden
nur ganze Wörter, nur im Text der Nachricht, nur bei der Anzeige.

**Warum an dieser Stelle:** Extras kommen zuletzt, wenn alle Szenarien stehen. Dieses ändert nur die Anzeige, nicht den
Vertrag. So bleibt der Test zu fremdem Text unberührt: Er muss nach diesem Schritt weiter grün sein.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 6.1 und 7.10). Schreibe zuerst `smileys.test.ts`:
> `Hallo :)` wird `Hallo 🙂`, `:D` wird 😀, `(y)` wird 👍, `Hallo :) :D (y)` wird `Hallo 🙂 😀 👍`. `Pfad:D`, `a:)b`
> und `Super :)!` bleiben **unverändert**. Die Abstände im Text bleiben genau erhalten. Ergänze einen Test in
> `MessageBubble.test.tsx`: Der Text der Nachricht zeigt das Emoji, der Name `senderName` wird **nicht** ersetzt. Zeig mir
> die fehlschlagenden Tests. Dann schreibe `replaceSmileys`: Der Text wird an den Leerzeichen in Wörter geteilt, nur
> Wörter, die genau `:)`, `:D` oder `(y)` sind, werden ersetzt, danach wird mit Leerzeichen zusammengefügt. Binde die
> Funktion in `MessageBubble.tsx` ein, **nur** für `content`. Das Ergebnis bleibt reiner Text in `{}`. Nichts committen.

**Test:** `smileys.test.ts` und `MessageBubble.test.tsx`, `docker build --target test --progress=plain web-ui`.
**Zuerst rot**, dann grün, **und** der Pflichttest `shows foreign text as plain text` bleibt grün.

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, der Import `./smileys` fehlte, und `shows smileys in the content
  as emojis` scheiterte. Der Test `does not replace smileys in the sender name` war schon grün, weil er nur eine künftige
  Fehlerquelle absichert. Die 128 bisherigen Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 142 Tests bestanden (12 in `smileys.test.ts`, 2 neue in
  `MessageBubble.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei 36 Dateien, der Pflichttest
  `shows foreign text as plain text` bleibt grün. Geprüft ist: `:)` wird 🙂, `:D` wird 😀, `(y)` wird 👍, auch mehrere
  und mehrfach. `Pfad:D`, `a:)b` und `Super :)!` bleiben unverändert, `:d` in Kleinbuchstaben ebenso. Die Abstände
  bleiben genau erhalten (`'  Hallo   :)  '` wird `'  Hallo   🙂  '`). In der Blase steht das Emoji, im Namen wird nichts
  ersetzt.
- Fehler gefunden und behoben: Mein erster Entwurf schlug in einem normalen Objekt nach. Ein Wort wie «constructor»
  wäre als `function Object() { [native code] }` angezeigt worden. Der neue Test `leaves words like constructor and
  toString unchanged` wurde rot (`Received: "function Object() { [native code] } …"`), danach eine `Map` statt des
  Objekts, die nur ihre eigenen Einträge kennt.
- Drei Gegenproben, je eine Sicherung ausgebaut, die Dateien danach unverändert wiederhergestellt (`cmp`): `replaceAll`
  statt ganzer Wörter macht 3 Tests rot (`Pfad:D`, `a:)b`, `Super :)!`). Smileys auch im Namen ersetzen macht den
  Namens-Test rot. Abstände zusammenfassen (`split(/\s+/)`) macht `keeps the spaces exactly as they were` rot.
- Echter Stack (`web-ui` neu gebaut, im Browser): `Hallo :) :D (y)` erscheint als `Hallo 🙂 😀 👍`, `Pfad:D und a:)b und
  Super :)!` und `Das Wort constructor und toString` bleiben unverändert, der Name `:) Anna` bleibt `:) Anna`. In der
  Datenbank steht weiter `:)`, `:D`, `(y)` (per `curl` abgefragt). Jakub sah auf seinem Bild zuerst die alte Version,
  weil sein Tab vor dem Neubau geladen war. Nach dem Neuladen funktionierte es.
- Entscheide von mir: `replaceSmileys` teilt nur an einem einfachen Leerzeichen, nicht an Tabs oder Zeilenumbrüchen.
  Eine Schleife statt `.map`. Es bleibt bei den drei Smileys der Spezifikation, weil die Abnahme 7.10 genau diese nennt.
- Nicht gemessen: Wie die Emojis auf anderen Systemen aussehen (Schriftbild), und dass die 2000-Zeichen-Grenze weiter
  den getippten Text zählt (so beschreibt es die Spezifikation, `MessageInput` zählt den Text und ersetzt nichts, ein
  eigener Test dafür fehlt). Drei Testnachrichten im Raum «Filme» in der lokalen Datenbank.
- Die Smileys werden erst bei der Anzeige ersetzt, damit sie als normaler getippter Text in der Datenbank bleiben und
  man bei einer Änderung nichts umspeichern müsste.
- Es werden nur die Smileys ersetzt, die frei als Wort stehen, und nur die vorgegebenen drei.
- Ein Emoji ist ein normales Zeichen und wird weiter als normaler Text angezeigt, darum bleibt S6 ganz. Ein normales
  Objekt kannte auch geerbte Namen wie «constructor», jetzt kennt die `Map` nur ihre eigenen Einträge.

---

## Schritt 19: Extra blinkender Tab

**Ziel:** `unreadTitle.ts` und die Einbindung in `ChatScreen.tsx` (Spezifikation 6.2). Liegt der Tab im Hintergrund
(`document.hidden`) und kommen neue **fremde** Nachrichten aus dem **Stream**, wechselt der Titel jede Sekunde zwischen
`(3) Gadu Chat` und `Gadu Chat`. Wird der Tab sichtbar, ist der Zähler 0 und der Titel `Gadu Chat`.

**Warum an dieser Stelle:** Das Extra hängt an der Rückgabe von `addMessage` aus Schritt 9 («war die Nachricht neu?») und an
`onmessage` des Streams aus Schritt 11. Beides steht jetzt. Der Test muss zeigen, dass nichts doppelt gezählt wird: weder
eigene Nachrichten noch der Verlauf noch der Neuaufbau nach einer Neuverbindung.

**Auftrag an die KI:**
> Lies `CLAUDE.md` und `docs/spec-chat-oberflaeche.md` (Abschnitte 6.2 und 7.10). Schreibe zuerst `unreadTitle.test.ts`
> mit angehaltener Uhr und einem ersetzten `document.hidden`: Eine neue fremde Nachricht aus dem Stream bei verstecktem Tab
> zählt, der Titel wechselt jede Sekunde zwischen `(1) Gadu Chat` und `Gadu Chat`, bei zwei Nachrichten `(2)`. Nicht
> gezählt werden: eigene Nachrichten, der Verlauf, der Neuaufbau der Liste nach einer Neuverbindung, eine Nachricht, deren
> `id` schon im `Set` steht, und jede Nachricht bei sichtbarem Tab. Beim Ereignis `visibilitychange` zu sichtbar wird der
> Zähler 0, das Wechseln stoppt, der Titel ist `Gadu Chat`. Zeig mir die fehlschlagenden Tests. Dann schreibe
> `unreadTitle.ts` und binde es **nur** am Empfang des Streams (`onmessage`) in `ChatScreen.tsx` ein, mit dem
> Rückgabewert von `addMessage`. Nichts committen.

**Test:** `unreadTitle.test.ts`, `docker build --target test --progress=plain web-ui`. **Zuerst rot**, dann grün. Danach
im Stack der Handgriff aus 7.10 (Annas Tab im Hintergrund, Ben sendet zwei Nachrichten).

**Geprüft und korrigiert:**

- Rot gezeigt: Vitest direkt in einem Node-Container, der Import `./unreadTitle` fehlte, und 3 neue
  `roomConnection`-Tests scheiterten (`expected "vi.fn()" to be called 1 times, but got 0 times`). Die bisherigen 142
  Tests blieben grün.
- Gemessen: `docker build --target test` Exit `0`, 157 Tests bestanden (9 in `unreadTitle.test.ts`, 3 neue in
  `roomConnection.test.ts`, 3 neue in `ChatScreen.test.tsx`), `scripts/check-code-rules.sh web-ui` sechs `PASS` bei
  38 Dateien. Geprüft ist, mit angehaltener Uhr und nachgebautem `document.hidden`: Eine fremde Nachricht bei
  verstecktem Tab zeigt sofort `(1) Gadu Chat`, nach einer Sekunde `Gadu Chat`, nach zwei wieder `(1) Gadu Chat`, bei
  zwei Nachrichten `(2)`. Eigene Nachrichten und jede Nachricht bei sichtbarem Tab zählen nicht (Titel bleibt, kein
  Zeitgeber läuft). Wird der Tab sichtbar, ist der Zähler 0, der Wechsel gestoppt und der Titel `Gadu Chat`, danach
  beginnt es wieder bei 1. Mit `stop()` ist alles weg, auch der Zeitgeber. `roomConnection` meldet eine Nachricht nur
  dann als neue Stream-Nachricht, wenn ihre `id` neu ist, nicht Doppelte, nicht den Verlauf und nicht den Neuaufbau
  der Liste. Der Chatbereich setzt den Titel und stellt ihn beim Verlassen zurück.
- Fünf Gegenproben, je eine Sicherung ausgebaut, die Dateien danach unverändert wiederhergestellt (`cmp`): eigene
  Nachrichten mitzählen, bei sichtbarem Tab zählen, beim Sichtbarwerden nicht zurücksetzen, Doppelte als neu melden,
  `stop()` weglassen. Jede machte passende Tests rot.
- Schwache Tests gefunden und behoben: Bei der Gegenprobe «bei sichtbarem Tab zählen» blieben alle Tests grün, und bei
  «eigene Nachrichten mitzählen» wurde nur ein ChatScreen-Test rot. Meine zwei Tests warteten 3 Sekunden und prüften
  dann `Gadu Chat`, aber der Wechsel steht nach 3 Sekunden zufällig wieder auf `Gadu Chat`. Jetzt prüfen sie sofort
  nach der Nachricht den Titel und dass kein Zeitgeber läuft (`getTimerCount()` gleich 0). Danach wurden beide
  Gegenproben rot.
- Echter Stack (`web-ui` neu gebaut), 7.10 im Browser, Titel alle halbe Sekunde abgetastet: Nach zwei Nachrichten von
  «Ben» im Hintergrund wechselte er `(1) Gadu Chat`, `(2) Gadu Chat`, `Gadu Chat`, `Gadu Chat`, `(2) Gadu Chat`,
  `(2) Gadu Chat`, `Gadu Chat` im Takt von etwa einer Sekunde. Nach dem Sichtbarwerden blieb er auf `Gadu Chat`
  (6 Messungen über 3 Sekunden).
- Entscheide von mir: Ein sechster Meldeweg `onNewStreamMessage` in `roomConnection`: Nur die Verbindung kennt die
  Antwort von `addMessage` («war neu?»), darum kann der Titel nie den Verlauf mitzählen. Die Zahl steht sofort da,
  danach wechselt sie alle 1000 ms (die Spezifikation lässt den Start offen). Der Kommentar «fünf Funktionen» in
  `RoomChat` ist auf «sechs» geändert.
- Nicht gemessen: Das Verstecken war im Browser simuliert (`document.hidden` überschrieben und `visibilitychange`
  ausgelöst), weil das Browser-Fenster, mit dem ich arbeite, Hintergrund-Tabs nicht als versteckt meldet. Ob das echte
  Wechseln des Tabs wie erwartet auslöst, ist in 7.10 von Hand zu prüfen. Nicht gemessen sind ausserdem das
  langsamere Blinken bei lange versteckten Tabs (Chrome drosselt Zeitgeber) und mehrere gleichzeitig offene Tabs.
- Der Titel zählt nur Nachrichten aus `onmessage`, weil Nachrichten aus dem Verlauf schon da waren und für die Person
  nichts Neues sind. Es zählen nur neue Nachrichten, die nach dem Weggehen vom Tab ankommen.
- `roomConnection` meldet nur Nachrichten mit neuer `id`: Manche Nachrichten kommen sowohl live als auch im Verlauf,
  und ohne den Check würden sie doppelt gezählt.
- Die zwei Tests waren schwach, weil der Wechsel nach 3 Sekunden zufällig auf der Hälfte ohne Zahl stand. Korrektur
  von mir: Die Tests failten dadurch nicht, sondern blieben grün, obwohl der Fehler eingebaut war. Sie hätten ihn also
  nicht bemerkt.

---

## Schritt 20: README

**Ziel:** Das README sagt, wie man den Stack startet (`cp .env.example .env`, `docker compose up -d --build`,
`http://localhost:8080`), wie man die Tests der Seite startet (`docker build --target test web-ui`) und die der
Java-Dienste (`mvn clean test`). Die Tabelle «Stand» führt `gateway` und `web-ui` als vorhanden. Spezifikation und Plan
stehen in der Dokumentenliste.

**Warum an dieser Stelle:** Erst wenn alles gebaut ist, steht fest, was im README stimmen muss. S8 verlangt es, und die
Bewertung prüft, ob die Befehle so laufen, wie sie dort stehen.

**Auftrag an die KI:**
> Lies `README.md` und `docs/spec-chat-oberflaeche.md` (Abschnitt 5.8). Ergänze einen Abschnitt zur Chat-Oberfläche mit
> den Befehlen zum Starten, der Adresse `http://localhost:8080`, dem Befehl für die Tests der Seite und der Aussage, dass
> die Tests der Java-Dienste mit `mvn clean test` laufen. Benenne in der Tabelle «Was gebaut wird» die Zeile `web-gateway`
> in `gateway` um (nginx, Stand «vorhanden») und führe `web-ui` (React, Stand «vorhanden»). Ergänze in «Dokumente»
> `docs/spec-chat-oberflaeche.md` und `docs/plan-chat-oberflaeche.md` mit je einem Satz. Erwähne
> `scripts/check-code-rules.sh web-ui`. Warne, falls ein Befehl den Datenträger löscht. `.env.example` nur ändern, wenn der
> Code eine neue Variable braucht, und sag, ob das der Fall ist. Nichts committen.

**Test:** Die Befehle im README laufen unverändert, in einem frischen Klon, Zeile für Zeile.

**Geprüft und korrigiert:**

- Geändert ist `README.md`: Der Abschnitt «Bauen, testen, starten» führt drei Befehle (`mvn clean test`,
  `docker build --target test --progress=plain web-ui`, `docker compose up -d --build`), und der alte Satz «Kein Dienst
  veröffentlicht einen Port… gehört später dem Gateway» heisst jetzt «Nur das Gateway veröffentlicht einen Port (8080)».
  Neu ist der Abschnitt «Die Chat-Oberfläche» mit Start, Adresse `http://localhost:8080`, Anmelden, Raumliste, dem
  zweiten Fenster (nicht «Tab duplizieren»), der Aufgabe des Gateways, den Befehlen `docker build --target test …` und
  `scripts/check-code-rules.sh web-ui` und der Warnung zu `docker compose down -v` (löscht alle Nachrichten). In der
  Tabelle «Was gebaut wird» heisst `web-gateway` jetzt `gateway` (nginx, vorhanden), neu ist `web-ui` (React,
  TypeScript, Vite, vorhanden), `keycloak` bleibt «folgt». In «Dokumente» stehen Spezifikation und Plan der
  Chat-Oberfläche mit je einem Satz. Der Satz zur Live-Zustellung sagt jetzt, dass man von aussen über das Gateway unter
  `/api/stream` hinkommt.
- `.env.example` ist nicht geändert und das war nicht nötig: Alle 8 Variablen im Compose-File stehen schon darin
  (verglichen).
- Gemessen, frischer Klon (`git clone` in einen leeren Ordner, kein `node_modules`, keine `.env`): `cp .env.example .env`
  und `docker compose config` laufen. `docker build --no-cache --target test --progress=plain web-ui` endet mit
  Exit `0`, `npm ci` holt 98 Pakete, 157 Tests bestanden. `scripts/check-code-rules.sh web-ui` meldet «alle Regeln
  eingehalten». `mvn clean test` endet mit Exit `0`, laut Berichten `chat-service` 70 Tests und `batch-writer` 46 Tests,
  0 Fehler. Im Log steht eine Zeile `[ERROR] Surefire is going to kill self fork JVM`, das ist eine Warnung am Ende des
  Laufs. Alle 11 Links im README zeigen auf vorhandene Dateien.
- Korrigiert: Der erste Lauf des Testbefehls im Klon zeigte keine Testzeilen, weil Docker alles aus dem Zwischenspeicher
  nahm (der Klon war inhaltlich gleich dem schon gebauten Stand). Darum der Lauf mit `--no-cache`. Ein Satz im README
  sagte «die Seite schickt Nachrichten wie bisher über RabbitMQ», das stimmt nicht genau: Gesendet wird per `POST` an
  den `chat-service`, der sie auf RabbitMQ legt. Das steht jetzt so da.
- Nicht gemessen: `docker compose up -d --build` in einem frischen Klon mit leerem Datenträger (kommt in Schritt 21,
  S1, weil es den laufenden Stack ersetzt) und die `scripts/verify-*.sh`. Der Name `web-gateway` steht noch in
  Java-Kommentaren (`ChatMessage.java`, `RabbitConfig.java`, ein Test) und in älteren Planungsdokumenten (`PLANUNG.md`,
  `docs/plan-chat-service.md`), das ist nicht Teil der Schritte.
- Docker merkt sich alle fertigen Stufen eines Builds, und der Klon war genau gleich wie der schon gebaute Stand. Um es
  richtig zu testen, braucht der Befehl `--no-cache`, damit alles selbst neu gebaut wird.
- Exit-Code 0 heisst, der Lauf ist erfolgreich ohne Fehler durchgelaufen. Bei einem roten Test bricht der Build in der
  Test-Stufe ab, und der Exit-Code ist nicht 0.

---

## Schritt 21: Abnahme und Messwerte

**Ziel:** Alle acht Szenarien laufen in dieser Reihenfolge auf demselben Stack aus einem frischen Klon, mit
`.env.example` als einziger Vorlage. Die Tabelle in 7.11 und die Liste «Noch nicht gemessen» in 8.2 der Spezifikation
sind mit **gemessenen** Werten gefüllt.

**Warum an dieser Stelle:** Erst jetzt gibt es etwas zu messen. «Bei mir geht es» zählt nicht. Viele Zahlen in der
Spezifikation (30 Sekunden, 1 Sekunde Wartezeit, `502`, Wartezeit bei ausgefallenem Postgres) sind bisher nur Annahmen.

**Auftrag an die KI:**
> Führe in einem frischen Klon mit `cp .env.example .env` die Befehle aus `docs/spec-chat-oberflaeche.md` Kapitel 7 aus,
> soweit sie Befehle sind: 7.1 (Start, nur ein offener Port), die `curl`-Teile von 7.2, der ruhige Stream aus 7.5, die
> `curl`-Teile von 7.6 und 7.7, 7.8 (`scripts/check-code-rules.sh web-ui`, `git ls-files`), 7.9
> (`docker build --target test --progress=plain web-ui` und `mvn clean test`). Miss ausserdem die Punkte der Liste
> «Noch nicht gemessen» in 8.2: `502` bei gestopptem `chat-service`, Start ohne Postgres (Senden und Stream laufen,
> `GET /messages` gibt `500` nach höchstens 5 Sekunden), `INSERT` abgelehnt, Verhalten des Gateways nach einem Neustart,
> die Dauer der Tests des `chat-service` mit dem zusätzlichen Postgres-Container. Die Handgriffe im Browser (S2 bis S7,
> Extras) führe **ich** aus und gebe dir die Werte. Trage alles in die Tabelle 7.11 und in 8.2 ein, mit Datum und
> Commit. Bei einem nicht bestandenen Szenario: **nichts schönreden**, nenne den Messwert und stopp. Nichts committen.

**Test:** die Abschluss-Prüfung unten.

**Geprüft und korrigiert:**

- Vor dem Start habe ich Jakub gefragt, ob ich den laufenden Stack samt Datenträger löschen darf
  (`docker compose down -v`, alle Testnachrichten weg). Er hat zugestimmt, danach habe ich in einem frischen Klon
  (`d8de679`) mit `cp .env.example .env` und `docker compose up -d --build` neu gestartet. Die Tabelle 7.11 und die
  Liste in 8.2 der Spezifikation sind mit den Messwerten gefüllt.
- Gemessen: S1 bis S8, Tests der Seite (Exit 0, 157 Tests, beide Pflichttests), Java-Tests (Exit 0, 70 und 46, keine
  Fehler), Smileys. S5: Meldung D verschwand 5,1 s nach dem Befehl. S4: «Wechsel 2» erschien 6 ms nach dem Klick.
  `502` bei gestopptem `chat-service` in 3 bis 4 ms. Ohne Postgres lief der `chat-service`, `POST` gab `202`, der Verlauf
  `500` nach 1,85 bis 2,0 s, die zwei Nachrichten kamen danach in die Datenbank. Ruhiger Stream: 90 s, Exit 28.
- Wer was gemacht hat: Jakub hat S2 (Browser), S3 und den blinkenden Tab selbst im Browser geprüft. Die Teile S4 bis S7
  und die Smileys habe ich im Browser-Fenster der App ausgeführt, weil Jakub das erlaubt hat. Alle Befehle stammen von
  mir. Jakub hatte S4 und Teile von S6 schon vorher auf dem alten Stack getestet und wollte sie nicht wiederholen. Auf
  mein Nachfragen (die Datenbank zeigte die Nachrichten nicht) habe ich sie auf dem frischen Stack selbst gemessen.
- Korrigiert: Jakub meldete bei S3 bis S6 «alles grün», aber in der Datenbank fehlten «Wechsel 1», «Wechsel 2», die
  img-Nachricht und die 2000-Zeichen-Nachricht. Ich habe sie nicht als gemessen eingetragen, sondern gefragt, und er
  erklärte, dass er sie früher getestet hatte. Meine Nummerierung der Fragen war falsch («4.» statt «3.»). In Jakubs
  Antwort zu Frage 2 stand «nie in die Datenbank»: Das ist falsch, denn die Nachrichten warten in der Queue
  `chat.persist` und der `batch-writer` schreibt sie, sobald Postgres wieder läuft (gemessen).
- Nicht gemessen und so in der Spezifikation eingetragen: der blinkende Tab auf dem frischen Stack (nur von Jakub im
  echten Tab auf dem alten Stack getestet), die hängende Postgres-Verbindung bis 30 s, ein von Hand abgelehntes
  `INSERT` (nur durch `ReadOnlyConnectionIntegrationTest` belegt), die 1-Sekunden-Lücke nach `onopen` gezielt, `504` bei
  hängendem `chat-service`, der Zeitunterschied der Java-Tests durch den Postgres-Container (kein Vergleichswert),
  Jakubs S3-Zeiten mit der Stoppuhr (er nannte «Millisekunden») und der Name `<b>dora</b>` (von Jakub geprüft, nicht
  von mir). Der Stack in dieser Abnahme läuft im Klon im Scratchpad-Ordner der Sitzung, nicht im Projektordner.
- Nachtrag nach der Abnahme (ein neuer Durchlauf auf einem frischen Klon von `a9fdb9c`): `scripts/verify-batch-writer.sh`
  und `scripts/verify-live-delivery.sh` scheiterten beide bei S2, weil die Prüfung «kein Port veröffentlicht» noch aus
  der Zeit vor dem Gateway stammt (gemessen: `veröffentlicht=1`, `ports-Zeilen=2`, die zweite Zeile war ein Kommentar
  mit dem Wort «ports»). Neu prüft `only_gateway_publishes_a_port` in `scripts/lib-verify.sh` vier Dinge: genau ein
  veröffentlichter Port, es ist das `gateway` mit `8080->80`, genau ein Schlüssel `ports:` in der Datei, genau ein
  `published` in `docker compose config`. Zwei Gegenproben im Klon (zusätzlicher Port bei `postgres`, Gateway ohne Port)
  machten S2 rot, danach liefen beide Skripte durch (Exit 0, S2 bis S7 PASS). Nicht geprüft: dass jede der vier
  Prüfungen einzeln etwas fängt. Jakub (sinngemäss): Es werden nur Zeilen mit Leerzeichen und dann `ports:` gezählt,
  weil Kommentare das Wort auch enthielten. Jede der vier Prüfungen fängt etwas anderes. Das Gateway muss einen Port
  veröffentlichen, sonst erreicht man die Seite nicht, und die alte Prüfung stammte aus der Zeit vor dem Gateway.
  Präzisiert von mir: veröffentlicht ist 8080 des Rechners (Port 80 im Container), und die vierte Prüfung liest die
  zusammengesetzte Konfiguration, nicht die Datei.
- Nachtrag, Aufräumen nach dem Durchlauf: Ein Subagent hat aus dem Code und den Dokumenten eine Reviewmappe (Artifact,
  privat) gebaut und dabei Unstimmigkeiten gemeldet. Ich habe sechs davon im Repository nachgeprüft, alle stimmten:
  «12 passed» und der Stand-Commit `40b5a3d` in der Spezifikation, «fünf» Meldewege in Schritt 11, der Test
  `does nothing when the open room is clicked again` neben der Aussage «Prüfung gestrichen» in Schritt 17, der Kommentar
  zu `Last-Event-ID` im `StreamController` und der «load-generator» im `MessageController`. Der letzte ist kein Fehler:
  Er ist in `PLANUNG.md` als späterer Dienst geplant. Korrigiert sind die Spezifikation (Stand, Beispielzeile, englische
  Titel der Pflichttests, Gateway-Satz in 8.1, Zeile für `RoomChat.tsx` in 3.3), die Felder bei Schritt 11 und 17 und
  Kommentare in Java, SQL und CSS (nur Kommentare, per `git diff` geprüft). Danach: Seite 157 Tests, Vite-Build, Java 70
  und 46, Regelprüfung PASS. Bewusst nicht geändert: die Aussagen «Meldungen in `ChatScreen`» in den Schritten 15 und 16
  (zu dem Zeitpunkt stimmten sie, Schritt 17 verschob sie), die README-Beispiele mit der `roomId …0001` (funktionieren
  mit jeder UUID). Nicht geprüft: Ob der Test aus Schritt 17 rot würde, wenn jemand den `key` ändert. Jakub (sinngemäss):
  Testtitel sind Code und gehören laut Projektregeln auf Englisch, also wurde die ältere deutsche Spezifikation an die
  laufenden Tests angepasst. Der Test beweist nur das gewünschte Nichtstun, ohne die entfernte Logik abzusichern, weil
  React bei gleichem `key` nichts neu baut. Die Seite lädt statt `Last-Event-ID` die letzten 50 Nachrichten aus der
  Datenbank nach und verhindert Duplikate per `id`-Prüfung, weil sie die Verbindung selbst schliesst und der Puffer des
  Servers nach einem Neustart leer wäre.
- Jakubs Antworten: Bei S7 bleibt der Text im Feld, «damit die Nachricht nicht verloren geht, wenn der Chat-Dienst sie
  nie hätte annehmen können». Ergänzt von mir: Die eigene Nachricht erscheint in der Liste erst, wenn sie über den
  Stream zurückkommt. Ohne Postgres «braucht der chat-service die Datenbank nicht, er kann Daten trotzdem verteilen»
  (stimmt, «nie» in die Datenbank war falsch, siehe oben, und es fehlte der Grund für `500`: Der Verlauf wird aus
  Postgres gelesen). Beim `502`: «weil das Gateway sofort merkt, dass niemand da ist, und selbst 502 antwortet» (richtig,
  ob es am Namen oder an der abgelehnten Verbindung liegt, habe ich nicht untersucht).

---

## Abschluss-Prüfung

- [x] Frischer Klon, `cp .env.example .env`, `docker compose up -d --build`: endet ohne Fehler (S1)
- [x] `docker compose ps --format '{{.Name}} {{.Ports}}' | grep -- '->'` gibt genau eine Zeile, beim `gateway` (S1)
- [x] `http://localhost:8080` zeigt die Anmeldung, drei Fenster chatten, Raumwechsel ohne Neuladen (S2 bis S4)
- [x] `docker compose restart chat-service` und `stop`/`start`: Meldungen D und B wie in 7.5 und 7.7, nichts doppelt (S5, S7)
- [x] Fremder Text bleibt Text, 2000 Zeichen gehen durch, ein leeres Feld sendet nichts (S6)
- [x] `docker build --target test --progress=plain web-ui`: Exit-Code `0`, beide Pflichttests dabei (Tests)
- [x] `mvn clean test` im Wurzelverzeichnis: alles grün
- [x] `scripts/check-code-rules.sh web-ui`, `… chat-service` und `… batch-writer`: `PASS` (S8)
- [x] Tabelle 7.11 der Spezifikation ausgefüllt, Liste «Noch nicht gemessen» in 8.2 nachgeführt
- [ ] `git status --short` sauber, `git ls-files | grep -E '(^|/)\.env$|node_modules'` ohne Ausgabe
- [ ] `git tag bewertung-3 && git push origin bewertung-3`

---

## Risiken beim Bauen

| Risiko | Woran man es merkt | Was tun |
|---|---|---|
| Die alten Tests des `chat-service` brechen, sobald Schritt 1 die Datenbank verlangt | `ChatServiceApplicationTest` oder eine `@SpringBootTest`-Klasse scheitert beim Start mit einem unaufgelösten Platzhalter | Schritt 1 komplett fertigstellen, bevor weitergemacht wird. Jede Testklasse mit ganzem Dienst bekommt den Container |
| Die Datenbank im Test ist nicht «nur lesen» | `ReadOnlyConnectionIntegrationTest` bleibt grün, obwohl `readOnlyMode=always` fehlt | Prüfen, dass der Test die URL aus `application.yml` benutzt (Platzhalter), nicht eine eigene |
| Lambdas im `chat-service` tauchen auf (zum Beispiel beim `RowMapper` oder in Tests) | `scripts/check-code-rules.sh chat-service` meldet `FAIL` | Als kleine Klasse oder als `for`-Schleife schreiben (`CLAUDE.md`) |
| Die Regelprüfung für `web-ui` ist zu lasch oder zu streng | Eine Probe, die rot sein sollte, ist grün, oder ein sauberer Code ist rot | Schritt 6: jede Probe einzeln zeigen lassen. Das Skript ist eine Näherung, die Grenzen stehen in seinem Kopf |
| Docker-Build der Seite braucht bei jedem Lauf lange (`npm ci`) | Jeder Testlauf dauert über eine Minute | Zum Wiederholen `docker run` mit eingehängtem Ordner, zum Abnehmen den verbindlichen Befehl |
| `crypto.randomUUID()` fehlt in jsdom | `session.test.ts` scheitert mit «randomUUID is not a function» | Test setzt die Funktion von Node, der Code bleibt unverändert |
| Scrollen und Umbrechen lassen sich in jsdom nicht prüfen (kein Layout) | Alle Tests grün, aber die Liste scrollt nicht mit oder ein langes Wort macht die Seite breiter | Nur die reine Funktion `isNearBottom` wird getestet. Scrollen, `overflow-wrap` und `min-width: 0` prüft der Handgriff in 7.6 im Browser |
| nginx löst `chat-service` nach einem Neustart nicht neu auf | Nach `docker compose restart chat-service` antwortet das Gateway weiter mit `502` | `resolver 127.0.0.11 valid=5s` und die Variablen prüfen (3.2). Änderung am Plan mit Grund |
| Der Stream hängt hinter dem Gateway | Nachrichten erscheinen verspätet oder gar nicht | `proxy_buffering off`, `proxy_http_version 1.1`, `Connection ""` am Stream prüfen (3.2, 5.3) |
| Die Zeit reicht nicht (Abgabe: 18.12.2026, 23:59) | Nach Schritt 17 ist der Abend weit fortgeschritten | Schritte 18 und 19 sind Extras und dürfen entfallen. Schritt 20 und 21 haben Vorrang, denn S8 und die Messwerte zählen |
| Chrome erlaubt nur 6 Verbindungen pro Host | Mit mehr als 6 Tabs hängt das Senden | Bekannte Grenze (Spezifikation 8.2), für die Prüfung reichen drei Fenster |

---

## Änderungen am Plan

Leer. Ab dem ersten Push steht hier jede Änderung mit **Datum, altem Text, neuem Text und Änderungsgrund**, je in
einem eigenen Commit.
