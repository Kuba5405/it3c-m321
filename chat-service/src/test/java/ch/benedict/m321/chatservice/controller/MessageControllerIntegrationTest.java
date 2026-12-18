package ch.benedict.m321.chatservice.controller;

import ch.benedict.m321.chatservice.PostgresTestContainer;
import ch.benedict.m321.chatservice.config.QueueNames;
import ch.benedict.m321.chatservice.dto.ChatMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.RabbitMQContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Der Weg von aussen nach innen, einmal ganz durch: HTTP rein,
 * Nachricht in der Queue raus (POST /messages), und der Verlauf aus Postgres
 * (GET /messages, Spezifikation 2.5).
 */
@SpringBootTest
@ContextConfiguration(initializers = PostgresTestContainer.PropertiesInitializer.class)
@AutoConfigureMockMvc
@Testcontainers
class MessageControllerIntegrationTest {

    @Container
    @ServiceConnection
    static RabbitMQContainer rabbitMq = new RabbitMQContainer("rabbitmq:3.13-management");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RabbitTemplate rabbitTemplate;

    /** Eigene, schreibende Verbindung nur für die Testdaten des Verlaufs. */
    private final JdbcTemplate writingJdbcTemplate = PostgresTestContainer.createWritingJdbcTemplate();

    /** Jeder Test bekommt einen frischen Raum, damit sich die Tests nicht in die Quere kommen. */
    private final UUID roomId = UUID.randomUUID();

    /** Räumt auf: Die Tabelle soll für die anderen Testklassen wieder leer sein. */
    @AfterEach
    void deleteTestData() {
        writingJdbcTemplate.update("DELETE FROM message");
    }

    /** Legt count Nachrichten "m1" bis "mcount" im Raum an, "m1" ist die älteste (eine Sekunde Abstand). */
    private void insertMessages(int count) {
        String sql = "INSERT INTO message (id, room_id, sender_id, sender_name, content, sent_at) "
                + "VALUES (?, ?, 'anna-id', 'Anna', ?, ?)";
        Instant start = Instant.parse("2026-12-17T20:00:00Z");
        for (int i = 1; i <= count; i++) {
            OffsetDateTime sentAt = OffsetDateTime.ofInstant(start.plusSeconds(i), ZoneOffset.UTC);
            writingJdbcTemplate.update(sql, UUID.randomUUID(), roomId, "m" + i, sentAt);
        }
    }

    /** Eine gültige Nachricht wird mit 202 angenommen und landet in der Queue. */
    @Test
    void acceptsMessageAndPutsItOnTheQueue() throws Exception {
        String requestBody = """
                {
                  "roomId": "3f2b1c4e-0000-0000-0000-000000000001",
                  "senderId": "anna",
                  "senderName": "Anna Muster",
                  "content": "Hallo zusammen"
                }
                """;

        mockMvc.perform(post("/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.sentAt").exists());

        ParameterizedTypeReference<ChatMessage> targetType = new ParameterizedTypeReference<>() {
        };
        ChatMessage message = rabbitTemplate.receiveAndConvert(
                QueueNames.PERSIST_QUEUE, 5000, targetType);

        assertNotNull(message);
        assertEquals("Hallo zusammen", message.content());
        assertEquals("Anna Muster", message.senderName());
    }

    /** Eine Nachricht ohne Inhalt wird abgelehnt und gelangt nicht in die Queue. */
    @Test
    void rejectsEmptyContent() throws Exception {
        String requestBody = """
                {
                  "roomId": "3f2b1c4e-0000-0000-0000-000000000001",
                  "senderId": "anna",
                  "senderName": "Anna Muster",
                  "content": "   "
                }
                """;

        mockMvc.perform(post("/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    /** Die älteste Nachricht steht zuerst, die neueste zuletzt (Spezifikation 2.5). */
    @Test
    void returnsHistoryOldestFirst() throws Exception {
        insertMessages(3);

        mockMvc.perform(get("/messages").param("roomId", roomId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].content").value("m1"))
                .andExpect(jsonPath("$[2].content").value("m3"));
    }

    /** Ohne limit kommen höchstens 50, und zwar die neuesten (m201 bis m250). */
    @Test
    void usesLimitOf50ByDefault() throws Exception {
        insertMessages(250);

        mockMvc.perform(get("/messages").param("roomId", roomId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(50))
                .andExpect(jsonPath("$[0].content").value("m201"))
                .andExpect(jsonPath("$[49].content").value("m250"));
    }

    /** Ein limit über 200 wird auf 200 gekürzt, es gibt keinen Fehler. */
    @Test
    void cutsLimitAbove200To200() throws Exception {
        insertMessages(250);

        mockMvc.perform(get("/messages").param("roomId", roomId.toString()).param("limit", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(200));
    }

    /** Ein kleineres limit wird genau eingehalten. */
    @Test
    void respectsASmallLimit() throws Exception {
        insertMessages(5);

        mockMvc.perform(get("/messages").param("roomId", roomId.toString()).param("limit", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].content").value("m4"))
                .andExpect(jsonPath("$[1].content").value("m5"));
    }

    /** 0, negative Zahlen, Text und Kommazahlen sind kein gültiges limit und geben 400. */
    @Test
    void rejectsInvalidLimit() throws Exception {
        String[] invalidLimits = {"0", "-1", "abc", "1.5"};

        for (String invalidLimit : invalidLimits) {
            mockMvc.perform(get("/messages").param("roomId", roomId.toString()).param("limit", invalidLimit))
                    .andExpect(status().isBadRequest());
        }
    }

    /** Ohne roomId weiss der Server nicht, welchen Raum er lesen soll: 400. */
    @Test
    void rejectsMissingRoomId() throws Exception {
        mockMvc.perform(get("/messages"))
                .andExpect(status().isBadRequest());
    }

    /** Eine roomId, die keine UUID ist, gibt 400. */
    @Test
    void rejectsRoomIdThatIsNoUuid() throws Exception {
        mockMvc.perform(get("/messages").param("roomId", "kein-raum"))
                .andExpect(status().isBadRequest());
    }

    /** Ein Raum ohne Nachrichten gibt ein leeres Array und keinen Fehler. */
    @Test
    void returnsEmptyArrayForEmptyRoom() throws Exception {
        mockMvc.perform(get("/messages").param("roomId", roomId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Die JSON-Felder heissen wie im Stream (roomId, senderName, sentAt), nicht wie die Spalten der Tabelle. */
    @Test
    void usesTheSameJsonFieldNamesAsTheStream() throws Exception {
        insertMessages(1);

        mockMvc.perform(get("/messages").param("roomId", roomId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").exists())
                .andExpect(jsonPath("$[0].roomId").value(roomId.toString()))
                .andExpect(jsonPath("$[0].senderId").value("anna-id"))
                .andExpect(jsonPath("$[0].senderName").value("Anna"))
                .andExpect(jsonPath("$[0].content").value("m1"))
                .andExpect(jsonPath("$[0].sentAt").value("2026-12-17T20:00:01Z"))
                .andExpect(jsonPath("$[0].room_id").doesNotExist())
                .andExpect(jsonPath("$[0].sender_name").doesNotExist())
                .andExpect(jsonPath("$[0].sent_at").doesNotExist());
    }
}
