package ch.benedict.m321.chatservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.test.context.ContextConfiguration;

/**
 * Beweist, dass der chat-service auch startet, wenn Postgres nicht da ist (Spezifikation 3.1).
 * Senden und Live-Stream laufen über RabbitMQ und sollen nicht an der Datenbank hängen. Der Pool
 * HikariCP öffnet die erste Verbindung erst beim ersten Zugriff, nicht beim Start.
 *
 * Dieser Test hat ABSICHTLICH keinen Postgres-Container: Die Platzhalter zeigen auf Port 1,
 * wo nichts lauscht.
 */
@SpringBootTest
@ContextConfiguration(initializers = StartWithoutPostgresIntegrationTest.NoPostgresInitializer.class)
class StartWithoutPostgresIntegrationTest {

    /** Setzt Verbindungsdaten, hinter denen keine Datenbank wartet. Eine kleine Klasse statt Lambda. */
    static class NoPostgresInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

        /** Trägt die Platzhalter aus application.yml ein, bevor der Kontext gebaut wird. */
        @Override
        public void initialize(ConfigurableApplicationContext context) {
            TestPropertyValues values = TestPropertyValues.of(
                    "POSTGRES_HOST=localhost",
                    "POSTGRES_PORT=1",
                    "POSTGRES_DB=gibt-es-nicht",
                    "POSTGRES_USER=niemand",
                    "POSTGRES_PASSWORD=geheim");
            values.applyTo(context);
        }
    }

    /** Fährt der Kontext trotz fehlender Datenbank hoch, ist der Test grün. Sonst wirft Spring eine Exception. */
    @Test
    void contextStartsWithoutPostgres() {
        // Kein Assert nötig: Der Start selbst ist der Beweis.
    }
}
