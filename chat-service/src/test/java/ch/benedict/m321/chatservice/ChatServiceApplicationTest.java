package ch.benedict.m321.chatservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ContextConfiguration;

/**
 * Prüft, dass der Spring-Kontext überhaupt hochfährt.
 * Ein RabbitMQ wird dafür nicht gebraucht: die Verbindung wird erst
 * beim ersten Senden aufgebaut, nicht beim Start. Die Datenbank-Einstellungen kommen wie bei
 * allen Tests mit ganzem Dienst aus dem Postgres-Container (PostgresTestContainer).
 */
@SpringBootTest
@ContextConfiguration(initializers = PostgresTestContainer.PropertiesInitializer.class)
class ChatServiceApplicationTest {

    /** Prüft, dass die ganze Anwendung startet. Fehlt eine Bean oder stimmt die Konfiguration nicht, scheitert schon dieser Test. */
    @Test
    void contextLoads() {
        // Kein Assert nötig. Fährt der Kontext nicht hoch, wirft Spring
        // eine Exception und der Test wird rot.
    }
}
