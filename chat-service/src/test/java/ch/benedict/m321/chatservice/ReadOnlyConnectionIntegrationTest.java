package ch.benedict.m321.chatservice;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.fail;

/**
 * Beweist, dass der chat-service die Datenbank nur lesen darf (Spezifikation 3.1 und 3.5).
 * Der batch-writer soll der einzige Schreiber bleiben. Dass readOnlyMode=always und
 * read-only: true das wirklich erzwingen, wird hier gegen einen ECHTEN Postgres gemessen
 * und nicht nur behauptet. Der JdbcTemplate hier ist derselbe, den später die
 * Verlauf-Abfrage benutzt, also dieselbe Verbindung wie im Betrieb.
 */
@SpringBootTest
@ContextConfiguration(initializers = PostgresTestContainer.PropertiesInitializer.class)
class ReadOnlyConnectionIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    /** Lesen muss gehen: sonst wäre der Verlauf nie abrufbar. Die Tabelle ist frisch, also leer. */
    @Test
    void selectWorksOnTheServiceConnection() {
        Integer count = jdbcTemplate.queryForObject("SELECT count(*) FROM message", Integer.class);

        assertEquals(0, count);
    }

    /**
     * Schreiben muss scheitern. Ginge der INSERT durch, könnte der chat-service Nachrichten
     * in die Datenbank schreiben und am batch-writer vorbei.
     */
    @Test
    void insertIsRejectedOnTheServiceConnection() {
        String insert = "INSERT INTO message (id, room_id, sender_id, sender_name, content, sent_at) "
                + "VALUES (?, ?, 'anna', 'Anna Muster', 'Hallo', now())";
        UUID messageId = UUID.randomUUID();
        UUID roomId = UUID.randomUUID();

        try {
            jdbcTemplate.update(insert, messageId, roomId);
            fail("Der INSERT hätte abgelehnt werden müssen");
        } catch (DataAccessException expected) {
            // Erwartet: Postgres oder der Treiber lehnt das Schreiben ab.
        }
    }
}
