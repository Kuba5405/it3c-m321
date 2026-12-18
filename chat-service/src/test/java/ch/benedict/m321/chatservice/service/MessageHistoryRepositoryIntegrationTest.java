package ch.benedict.m321.chatservice.service;

import ch.benedict.m321.chatservice.PostgresTestContainer;
import ch.benedict.m321.chatservice.dto.ChatMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ContextConfiguration;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Prüft die Verlauf-Abfrage gegen einen ECHTEN Postgres (Spezifikation 3.1). Ein Mock würde
 * hier nichts beweisen: Reihenfolge, LIMIT und die Zeitstempel entscheiden sich in der Datenbank.
 *
 * Die Testdaten schreibt der Test über eine EIGENE Verbindung, denn die Verbindung des Dienstes
 * ist nur lesend (ReadOnlyConnectionIntegrationTest). Nach jedem Test werden die Zeilen wieder
 * gelöscht, weil der Container von allen Testklassen geteilt wird.
 */
@SpringBootTest
@ContextConfiguration(initializers = PostgresTestContainer.PropertiesInitializer.class)
class MessageHistoryRepositoryIntegrationTest {

    private static final String INSERT_SQL = "INSERT INTO message "
            + "(id, room_id, sender_id, sender_name, content, sent_at) VALUES (?, ?, ?, ?, ?, ?)";

    /** Die Abfrage, die wir testen. Sie benutzt die nur lesende Verbindung des Dienstes. */
    @Autowired
    private MessageHistoryRepository messageHistoryRepository;

    /** Eigene, schreibende Verbindung nur für die Testdaten. */
    private final JdbcTemplate writingJdbcTemplate = createWritingJdbcTemplate();

    /** Jeder Test bekommt einen frischen Raum, damit sich die Tests nicht in die Quere kommen. */
    private final UUID roomId = UUID.randomUUID();

    /** Baut die schreibende Verbindung zum Test-Container, ohne readOnlyMode. */
    private static JdbcTemplate createWritingJdbcTemplate() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource();
        dataSource.setUrl(PostgresTestContainer.POSTGRES.getJdbcUrl());
        dataSource.setUsername(PostgresTestContainer.POSTGRES.getUsername());
        dataSource.setPassword(PostgresTestContainer.POSTGRES.getPassword());
        return new JdbcTemplate(dataSource);
    }

    /** Räumt auf: Die Tabelle soll für die anderen Testklassen wieder leer sein. */
    @AfterEach
    void deleteTestData() {
        writingJdbcTemplate.update("DELETE FROM message");
    }

    /** Schreibt eine Nachricht mit frei wählbarer id und Zeit in die Tabelle. */
    private void insert(UUID id, UUID room, String content, Instant sentAt) {
        OffsetDateTime sentAtUtc = OffsetDateTime.ofInstant(sentAt, ZoneOffset.UTC);
        writingJdbcTemplate.update(INSERT_SQL, id, room, "anna-id", "Anna", content, sentAtUtc);
    }

    /** Schreibt fünf Nachrichten, eine pro Minute, von "m1" (älteste) bis "m5" (neueste). */
    private void insertFiveMessages() {
        Instant start = Instant.parse("2026-12-17T20:00:00Z");
        for (int i = 1; i <= 5; i++) {
            Instant sentAt = start.plusSeconds(60L * i);
            insert(UUID.randomUUID(), roomId, "m" + i, sentAt);
        }
    }

    /** Sammelt die Texte der Nachrichten in Listenreihenfolge, damit der Test sie vergleichen kann. */
    private String contentsOf(List<ChatMessage> messages) {
        StringBuilder contents = new StringBuilder();
        for (ChatMessage message : messages) {
            contents.append(message.content()).append(" ");
        }
        return contents.toString().trim();
    }

    /** Es müssen die NEUESTEN limit Nachrichten kommen, nicht die ältesten, und die älteste zuerst. */
    @Test
    void returnsNewestMessagesOldestFirst() {
        insertFiveMessages();

        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, 3);

        assertEquals("m3 m4 m5", contentsOf(messages));
    }

    /** Nachrichten anderer Räume dürfen nie im Verlauf auftauchen. */
    @Test
    void leavesOutMessagesOfOtherRooms() {
        insertFiveMessages();
        UUID otherRoom = UUID.randomUUID();
        insert(UUID.randomUUID(), otherRoom, "fremd", Instant.parse("2026-12-17T21:00:00Z"));

        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, 50);

        assertEquals("m1 m2 m3 m4 m5", contentsOf(messages));
    }

    /**
     * Bei gleichem sent_at entscheidet die id. Mit limit 2 müssen die zwei GRÖSSTEN ids kommen,
     * aufsteigend. Ohne die zweite Sortierung wäre die Auswahl dem Zufall überlassen.
     */
    @Test
    void decidesByIdWhenSentAtIsEqual() {
        Instant sameTime = Instant.parse("2026-12-17T20:00:00Z");
        insert(UUID.fromString("00000000-0000-4000-8000-000000000001"), roomId, "id1", sameTime);
        insert(UUID.fromString("00000000-0000-4000-8000-000000000002"), roomId, "id2", sameTime);
        insert(UUID.fromString("00000000-0000-4000-8000-000000000003"), roomId, "id3", sameTime);

        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, 2);

        assertEquals("id2 id3", contentsOf(messages));
    }

    /** Ein Raum ohne Nachrichten gibt eine leere Liste und keinen Fehler. */
    @Test
    void returnsEmptyListForEmptyRoom() {
        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, 50);

        assertTrue(messages.isEmpty());
    }

    /** Alle sechs Felder müssen stimmen. sent_at wird zum Instant, mit den 6 Stellen, die Postgres speichert. */
    @Test
    void mapsAllFieldsOfTheRecord() {
        UUID messageId = UUID.randomUUID();
        Instant sentAt = Instant.parse("2026-12-17T20:15:03.713518Z");
        insert(messageId, roomId, "Hallo zusammen", sentAt);

        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, 50);

        assertEquals(1, messages.size());
        ChatMessage message = messages.get(0);
        assertEquals(messageId, message.id());
        assertEquals(roomId, message.roomId());
        assertEquals("anna-id", message.senderId());
        assertEquals("Anna", message.senderName());
        assertEquals("Hallo zusammen", message.content());
        assertEquals(sentAt, message.sentAt());
    }
}
