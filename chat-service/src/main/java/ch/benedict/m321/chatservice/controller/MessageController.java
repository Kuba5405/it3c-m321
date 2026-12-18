package ch.benedict.m321.chatservice.controller;

import ch.benedict.m321.chatservice.dto.AcceptedResponse;
import ch.benedict.m321.chatservice.dto.ChatMessage;
import ch.benedict.m321.chatservice.dto.SendMessageRequest;
import ch.benedict.m321.chatservice.service.MessageHistoryRepository;
import ch.benedict.m321.chatservice.service.MessageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/**
 * Die interne REST-Schnittstelle des chat-service: Nachrichten senden (POST) und
 * den Verlauf eines Raums lesen (GET), beide unter /messages.
 *
 * Erreichbar ist sie nur aus dem Docker-Netz — das gateway und der
 * load-generator rufen sie auf. Deshalb prüft dieser Dienst kein Token.
 */
@RestController
@RequiredArgsConstructor
public class MessageController {

    /** Standard für limit, wenn die Seite keinen Wert mitschickt (Spezifikation 2.5). */
    private static final int DEFAULT_LIMIT = 50;

    /** Grösster erlaubter Wert. Was darüber liegt, wird auf diesen Wert gekürzt. */
    private static final int MAX_LIMIT = 200;

    private final MessageService messageService;

    private final MessageHistoryRepository messageHistoryRepository;

    /**
     * Nimmt eine Nachricht entgegen.
     *
     * Antwort ist 202 und nicht 201, weil die Nachricht angenommen, aber
     * noch nirgends gespeichert ist. Der Statuscode sagt genau das aus,
     * was das System tut.
     */
    @PostMapping("/messages")
    public ResponseEntity<AcceptedResponse> send(@Valid @RequestBody SendMessageRequest request) {
        AcceptedResponse response = messageService.accept(request);
        return ResponseEntity.accepted().body(response);
    }

    /**
     * Gibt die neuesten Nachrichten eines Raums zurück, die älteste zuerst (Spezifikation 2.5).
     *
     * Die Seite ruft das beim Betreten eines Raums auf, weil der Stream nur zeigt, was nach dem
     * Verbinden gesendet wird. Eine fehlende oder ungültige roomId und ein limit, das keine ganze
     * Zahl ist, lehnt Spring schon vor dieser Methode mit 400 ab. Zahlen unter 1 prüfen wir selbst.
     * Ist Postgres nicht erreichbar, wirft die Abfrage und Spring antwortet mit 500, dafür
     * braucht es keinen eigenen Code.
     */
    @GetMapping("/messages")
    public List<ChatMessage> history(
            @RequestParam UUID roomId,
            @RequestParam(defaultValue = "" + DEFAULT_LIMIT) int limit) {
        if (limit < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "limit muss mindestens 1 sein");
        }
        int cutLimit = Math.min(limit, MAX_LIMIT);
        List<ChatMessage> messages = messageHistoryRepository.findLatest(roomId, cutLimit);
        return messages;
    }
}
