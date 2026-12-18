package ch.benedict.m321.chatservice.service;

import ch.benedict.m321.chatservice.dto.ChatMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * Der einzige Ort im chat-service, der aus der Datenbank liest.
 *
 * Wer die Seite neu öffnet oder den Raum wechselt, soll die letzten Nachrichten sehen
 * (Spezifikation 2.5). Der Stream liefert nur, was NACH dem Verbinden gesendet wird. Die
 * Verbindung hier ist nur lesend (application.yml), geschrieben wird allein im batch-writer.
 */
@Repository
@RequiredArgsConstructor
public class MessageHistoryRepository {

    /**
     * Die Abfrage aus Spezifikation 3.1. ORDER BY sent_at DESC mit LIMIT holt die NEUESTEN
     * Nachrichten und passt zum Index (room_id, sent_at DESC). id DESC entscheidet bei
     * gleichem sent_at, damit die Reihenfolge immer gleich ist.
     */
    private static final String SELECT_SQL = "SELECT id, room_id, sender_id, sender_name, content, sent_at "
            + "FROM message WHERE room_id = ? ORDER BY sent_at DESC, id DESC LIMIT ?";

    private final JdbcTemplate jdbcTemplate;

    /**
     * Gibt die neuesten limit Nachrichten eines Raums zurück, die älteste zuerst.
     *
     * Die Datenbank liefert die neueste zuerst, denn nur so greift LIMIT auf die richtigen
     * Zeilen. Die Seite will die älteste oben, darum wird die Liste danach umgedreht.
     */
    public List<ChatMessage> findLatest(UUID roomId, int limit) {
        ChatMessageRowMapper rowMapper = new ChatMessageRowMapper();
        List<ChatMessage> newestFirst = jdbcTemplate.query(SELECT_SQL, rowMapper, roomId, limit);
        Collections.reverse(newestFirst);
        return newestFirst;
    }

    /**
     * Macht aus einer Zeile der Tabelle message einen ChatMessage. Eine kleine Klasse statt
     * Lambda, damit man sie Zeile für Zeile vorlesen kann.
     */
    private static class ChatMessageRowMapper implements RowMapper<ChatMessage> {

        /**
         * Liest die sechs Spalten. sent_at kommt als OffsetDateTime aus dem Treiber (timestamptz)
         * und wird zum Instant, so wie ChatMessage ihn hat.
         */
        @Override
        public ChatMessage mapRow(ResultSet resultSet, int rowNumber) throws SQLException {
            UUID id = resultSet.getObject("id", UUID.class);
            UUID roomId = resultSet.getObject("room_id", UUID.class);
            String senderId = resultSet.getString("sender_id");
            String senderName = resultSet.getString("sender_name");
            String content = resultSet.getString("content");
            OffsetDateTime sentAtWithZone = resultSet.getObject("sent_at", OffsetDateTime.class);
            return new ChatMessage(id, roomId, senderId, senderName, content, sentAtWithZone.toInstant());
        }
    }
}
