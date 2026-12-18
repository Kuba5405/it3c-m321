package ch.benedict.m321.chatservice;

import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.nio.file.Path;

/**
 * Baut den Datenbank-Container für die Tests, an genau EINER Stelle.
 *
 * Alle Tests, die den ganzen chat-service starten, sollen dieselbe Datenbank bekommen,
 * mit derselben init.sql wie im docker-compose-Stack. Würde jeder Test sie selbst bauen,
 * könnten sie auseinanderlaufen, und ein Test bliebe grün, obwohl der Stack etwas anderes tut.
 * Die Klasse ist dem PostgresTestContainer des batch-writer nachgebaut.
 */
public final class PostgresTestContainer {

    /**
     * Der eine Container für die ganze Testausführung. Er wird von Hand im static-Block
     * gestartet und nicht von JUnit, damit er für alle Testklassen am Leben bleibt und nur
     * einmal Zeit kostet.
     */
    public static final PostgreSQLContainer<?> POSTGRES = create();

    static {
        POSTGRES.start();
    }

    /**
     * Diese Klasse ist eine reine Werkzeugsammlung und wird nie erzeugt.
     */
    private PostgresTestContainer() {
    }

    /**
     * Baut den Container Schritt für Schritt auf, startet ihn aber noch nicht.
     *
     * Die init.sql kommt in den Ordner, den das Postgres-Image beim ersten Start
     * ausführt. Genau das macht auch docker-compose. Die Zeitgrenzen sind dieselben
     * wie in application.yml: ein hängender Server darf den Test nicht ewig festhalten.
     */
    public static PostgreSQLContainer<?> create() {
        PostgreSQLContainer<?> container = new PostgreSQLContainer<>("postgres:16-alpine");
        Path initScript = initScriptPath();
        MountableFile initScriptFile = MountableFile.forHostPath(initScript);
        container.withCopyFileToContainer(initScriptFile, "/docker-entrypoint-initdb.d/init.sql");
        container.withUrlParam("connectTimeout", "5");
        container.withUrlParam("socketTimeout", "30");
        return container;
    }

    /**
     * Berechnet den absoluten Pfad der init.sql. Der Test soll nicht davon abhängen,
     * von wo aus Maven oder die Entwicklungsumgebung ihn startet. Der Pfad geht
     * vom Modulordner chat-service/ eine Ebene nach oben.
     */
    private static Path initScriptPath() {
        Path relativePath = Path.of("..", "postgres", "init.sql");
        Path absolutePath = relativePath.toAbsolutePath();
        return absolutePath.normalize();
    }

    /**
     * Baut eine EIGENE, schreibende Verbindung zum Container, ohne readOnlyMode. Tests brauchen sie,
     * um Testdaten in die Tabelle zu legen, denn die Verbindung des Dienstes ist nur lesend.
     */
    public static JdbcTemplate createWritingJdbcTemplate() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource();
        dataSource.setUrl(POSTGRES.getJdbcUrl());
        dataSource.setUsername(POSTGRES.getUsername());
        dataSource.setPassword(POSTGRES.getPassword());
        return new JdbcTemplate(dataSource);
    }

    /**
     * Gibt die Verbindungsdaten als Kommandozeilen-Argumente zurück, für Tests, die eine
     * Anwendung selbst starten (TwoInstancesIntegrationTest). Die Namen sind genau die
     * Platzhalter aus application.yml. So benutzt der Test die URL aus application.yml
     * samt readOnlyMode=always und baut keine eigene.
     */
    public static String[] commandLineArguments() {
        String port = String.valueOf(POSTGRES.getMappedPort(PostgreSQLContainer.POSTGRESQL_PORT));
        String[] arguments = {
                "--POSTGRES_HOST=" + POSTGRES.getHost(),
                "--POSTGRES_PORT=" + port,
                "--POSTGRES_DB=" + POSTGRES.getDatabaseName(),
                "--POSTGRES_USER=" + POSTGRES.getUsername(),
                "--POSTGRES_PASSWORD=" + POSTGRES.getPassword()};
        return arguments;
    }

    /**
     * Sagt dem Spring-Kontext, wo die Test-Datenbank gerade lauscht. Der Container bekommt
     * bei jedem Lauf einen anderen Port, darum lässt sich die Adresse nicht in eine Datei
     * schreiben.
     *
     * Gesetzt werden die Platzhalter aus application.yml (POSTGRES_HOST und so weiter) und
     * NICHT spring.datasource.url. So gilt im Test die URL aus application.yml, mit
     * readOnlyMode=always. Absichtlich kein Lambda und kein @DynamicPropertySource: eine
     * kleine Klasse, die man Zeile für Zeile vorlesen kann.
     */
    public static class PropertiesInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

        /**
         * Setzt die Verbindungsdaten, bevor der Kontext gebaut wird. Sie haben Vorrang
         * vor den Vorgabewerten in application.yml.
         */
        @Override
        public void initialize(ConfigurableApplicationContext context) {
            String port = String.valueOf(POSTGRES.getMappedPort(PostgreSQLContainer.POSTGRESQL_PORT));
            TestPropertyValues values = TestPropertyValues.of(
                    "POSTGRES_HOST=" + POSTGRES.getHost(),
                    "POSTGRES_PORT=" + port,
                    "POSTGRES_DB=" + POSTGRES.getDatabaseName(),
                    "POSTGRES_USER=" + POSTGRES.getUsername(),
                    "POSTGRES_PASSWORD=" + POSTGRES.getPassword());
            values.applyTo(context);
        }
    }
}
