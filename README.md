# M321 — Chat-App (Klasse IT3c)

Lernprojekt zum Modul **M321 Verteilte Systeme / Microservices**. Wir bauen gemeinsam eine
Chat-Anwendung aus mehreren Services, die über eine Message Queue miteinander reden und mit
docker-compose gestartet werden.

## Für Lernende: so startest du

1. Dieses Repository **forken** (Button «Fork» oben rechts).
2. Deinen Fork klonen:
   ```bash
   git clone https://github.com/<dein-benutzername>/it3c-m321.git
   cd it3c-m321
   ```
3. Voraussetzungen installieren: **Java 21**, **Maven**, **Docker Desktop**, **Git**.
4. Lokale Umgebungsdatei anlegen und die Werte anpassen:
   ```bash
   cp .env.example .env
   ```
5. Die Planung lesen (siehe unten) — erst verstehen, dann programmieren.

Alle Aufgaben werden in **deinem Fork** gelöst. Das Original-Repository bleibt die Referenz.

## Bauen, testen, starten

```bash
mvn clean test                                        # Tests der Java-Dienste (chat-service und batch-writer), in einem Lauf
docker build --target test --progress=plain web-ui    # Tests der Seite (Vitest), laufen beim Bauen im Container
docker compose up -d --build                          # alle Dienste im Netz chat-net, nur das Gateway auf Port 8080
```

Für `mvn test` muss **Docker laufen**: RabbitMQ und PostgreSQL starten dabei per Testcontainers
als echte Container. Die Tests der Seite brauchen nur Docker, kein Node auf deinem Rechner. Nur
das **Gateway** veröffentlicht einen **Port** auf den Host (8080). Alle anderen Dienste sind nur im
Netz `chat-net` erreichbar.

### Eine Nachricht von Hand durch das System schicken

Weil kein Port offen ist, schickt ein kurzlebiger Container die Nachricht von innen:

```bash
docker run --rm --network chat-net curlimages/curl -s -X POST http://chat-service:8080/messages \
  -H 'Content-Type: application/json' \
  -d '{"roomId":"3f2b1c4e-0000-0000-0000-000000000001","senderId":"anna","senderName":"Anna Muster","content":"Hallo"}'
```

Und nachsehen, ob sie in der Datenbank angekommen ist (die Werte stehen in deiner `.env`):

```bash
docker compose exec postgres psql -U chat -d chat -c "SELECT sent_at, sender_name, content FROM message ORDER BY sent_at DESC LIMIT 5"
```

Die Tabelle `message` legt `postgres/init.sql` an, und zwar **einmal**, beim ersten Start mit
leerem Datenträger. Wer sie ändert, braucht `docker compose down -v`.

### Prüfen, ob der batch-writer tut, was er soll

```bash
scripts/verify-batch-writer.sh   # Szenarien S2 bis S7 auf einem frischen Stack (dauert einige Minuten)
scripts/check-code-rules.sh      # Szenario S8: Regeln aus CLAUDE.md im Quelltext
```

Das erste Skript löscht den Stack samt Datenträger und baut ihn neu auf. Es lässt ihn am Ende laufen.

### Live-Zustellung: Nachrichten sofort anzeigen (SSE)

Der `chat-service` stellt jede angenommene Nachricht per Server-Sent Events an alle Clients zu, die
gerade im selben Raum verbunden sind. Jede Instanz hat dafür eine **eigene** Queue am Exchange
`chat.delivery`. Der Endpunkt selbst ist nur im Docker-Netz erreichbar, von aussen kommt man über das
Gateway unter `/api/stream` hin. Ein Client im Raum öffnen:

```bash
docker run --rm --network chat-net curlimages/curl -sN -H 'Accept: text/event-stream' \
  "http://chat-service:8080/stream?roomId=3f2b1c4e-0000-0000-0000-000000000001"
```

In einem zweiten Terminal die Nachricht von oben senden: sie erscheint sofort im ersten. Mit zwei
Instanzen (`docker compose up -d --scale chat-service=2`) erreicht eine Nachricht beide Clients, egal
an welcher Instanz sie angenommen wurde. Verbindet ein Client nach einem Abbruch mit dem Header
`Last-Event-ID`, holt er nach, was er verpasst hat. Alles Weitere steht in
[`docs/spec-live-zustellung.md`](docs/spec-live-zustellung.md).

```bash
scripts/verify-live-delivery.sh   # Szenarien S2 bis S7 der Live-Zustellung (dauert einige Minuten)
scripts/check-code-rules.sh chat-service   # Szenario S8 für den chat-service
```

**Achtung:** `scripts/verify-live-delivery.sh` löscht zuerst den ganzen Stack samt Datenträger
(`docker compose down -v`). **Alle gespeicherten Nachrichten gehen verloren.** Das gilt wie beim
`batch-writer`-Skript. Beide Skripte teilen ihre Hilfsfunktionen in `scripts/lib-verify.sh`.
`scripts/check-code-rules.sh` ohne Argument prüft den `batch-writer` streng, mit `chat-service`
gilt die Regel aus dem Auftrag, und `--strict` erzwingt die strenge Regel für jeden Ordner.

## Die Chat-Oberfläche

Nach dem Start (`cp .env.example .env`, dann `docker compose up -d --build`) läuft die Seite unter
**http://localhost:8080**. Sie ist die einzige Adresse, die von aussen erreichbar ist.

1. Namen eingeben und «Anmelden». Es gibt kein Login: Der Name gilt nur für diesen Tab.
2. In der Raumliste links einen der 8 Räume wählen, rechts steht der Verlauf. Nachrichten anderer
   erscheinen sofort, ohne Neuladen.
3. Für einen zweiten Absender ein **neues Fenster** öffnen (nicht «Tab duplizieren», das kopiert die
   Identität des Tabs).

Das Gateway (nginx) reicht `/api/…` an den `chat-service` weiter und alles andere an die Seite
(`web-ui`). So hat die Seite nur einen Ursprung, und es braucht kein CORS. Den Verlauf liest der
`chat-service` aus PostgreSQL. Gesendet wird per `POST` an den `chat-service`, der die Nachricht auf
RabbitMQ legt.

```bash
docker build --target test --progress=plain web-ui   # Tests der Seite, aus dem Hauptordner. Exit-Code 0 heisst: alle grün
scripts/check-code-rules.sh web-ui                   # Szenario S8: Regeln aus CLAUDE.md für TypeScript, CSS und HTML
```

`docker build --target test` baut die Seite und führt dabei alle Tests aus. Ein roter Test lässt
den Build scheitern. Mit `--progress=plain` siehst du jede Testzeile.

**Achtung:** `docker compose down -v` löscht den Datenträger von PostgreSQL. **Alle gespeicherten
Nachrichten gehen verloren.** Ohne `-v` bleiben sie erhalten.

Die Beschreibung steht in [`docs/spec-chat-oberflaeche.md`](docs/spec-chat-oberflaeche.md), der Weg
dorthin in [`docs/plan-chat-oberflaeche.md`](docs/plan-chat-oberflaeche.md).

## Was gebaut wird

| Baustein | Technologie | Aufgabe | Stand |
|---|---|---|---|
| chat-service | Spring Boot 3, Java 21 | Nimmt Nachrichten per `POST /messages` an, legt sie auf Queue und Fanout-Exchange und stellt sie per SSE (`GET /stream`) an die verbundenen Clients zu | vorhanden |
| rabbitmq | RabbitMQ 3.13 | Message Queue zwischen den Services | vorhanden |
| batch-writer | Spring Boot 3, Java 21 | Holt Nachrichten aus `chat.persist` und schreibt sie stapelweise (500 oder 200 ms) in PostgreSQL. Einziger Schreiber | vorhanden |
| postgres | PostgreSQL 16 | Speichert den Chat-Verlauf, Tabelle `message` | vorhanden |
| keycloak | Keycloak | Login (OIDC) | folgt |
| gateway | nginx | Einziger nach aussen offener Port (8080). Reicht `/api/…` an den `chat-service`, alles andere an die Seite | vorhanden |
| web-ui | React, TypeScript, Vite | Browser-Client: Anmeldung, Raumliste, Nachrichten, Senden | vorhanden |

Alles unterhalb des Gateways läuft in einem internen Docker-Netzwerk und ist von aussen nicht
erreichbar.

## Dokumente

- [`PLANUNG.md`](PLANUNG.md) — Auftrag, Stack, Architektur, Nachrichtenfluss, Queues, Datenmodell,
  Umsetzungsreihenfolge. Das ist die Grundlage für alles Weitere.
- [`docs/design/2026-08-28-chat-app-planung.html`](docs/design/2026-08-28-chat-app-planung.html)
  — grafische Fassung der Planung, lokal im Browser öffnen.
- [`docs/plan-chat-service.md`](docs/plan-chat-service.md) — Schritt-für-Schritt-Plan, nach dem
  der `chat-service` gebaut wurde. Jeder Schritt mit Test.
- [`docs/spec-batch-writer.md`](docs/spec-batch-writer.md) — Spezifikation des `batch-writer`:
  Vertrag, Verhalten in jedem Fehlerfall, Datenmodell, Entscheidungen, Abnahmekriterien und die
  gemessenen Randfälle.
- [`docs/plan-batch-writer.md`](docs/plan-batch-writer.md) — Umsetzungsplan des `batch-writer`, in
  der Reihenfolge, in der er gebaut wurde (siehe `git log`).
- [`docs/spec-live-zustellung.md`](docs/spec-live-zustellung.md) — Spezifikation der Live-Zustellung:
  Vertrag, Queues, Verhalten in jedem Fall, Entscheidungen, Abnahmekriterien.
- [`docs/plan-live-zustellung.md`](docs/plan-live-zustellung.md) — Umsetzungsplan der Live-Zustellung,
  Schritt für Schritt, mit den Aufträgen an die KI und dem, was ich daran geprüft und geändert habe.
- [`docs/spec-chat-oberflaeche.md`](docs/spec-chat-oberflaeche.md) — Spezifikation der Chat-Oberfläche:
  Vertrag zum Backend, Bildschirme, Verhalten in jedem Fall, Entscheidungen, Abnahmekriterien.
- [`docs/plan-chat-oberflaeche.md`](docs/plan-chat-oberflaeche.md) — Umsetzungsplan der
  Chat-Oberfläche in 21 Schritten, mit dem Auftrag an die KI, dem Test und dem, was ich daran geprüft
  und geändert habe.
- [`CLAUDE.md`](CLAUDE.md) — Codestil-Regeln für dieses Projekt. Gelten auch für dich.
- [`docs/flipchart-chat-app.png`](docs/flipchart-chat-app.png) — das Flipchart aus der Lektion,
  von dem die Planung ausgeht.

## Codestil, kurz

Der Massstab ist: **kann eine lernende Person jede Zeile vorlesen und sagen, was sie tut?**

- Eine Anweisung pro Zeile, Zwischenresultate in benannte Variablen.
- `for`-Schleife statt Stream, `if` statt verschachteltem Ternary.
- Sprechende Namen in ganzen Wörtern.
- Über jeder Methode ein bis zwei Sätze: was sie tut und warum es sie gibt.
- Kommentare auf Deutsch, als Erklärung an eine Mitlernende.

Die vollständigen Regeln stehen in [`CLAUDE.md`](CLAUDE.md).
