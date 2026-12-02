package com.examly.springapp.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 23-D: the payment webhook is authenticated by its HMAC signature.
 *
 * <p>The signature is computed here independently of the production helper with
 * JCA directly, so the test does not validate the code against itself.
 */
@SpringBootTest(properties = "payment.webhook.secret=test-webhook-secret-0123456789")
@AutoConfigureMockMvc
public class PaymentWebhookTest {

    private static final String SECRET = "test-webhook-secret-0123456789";
    private static final String PAYLOAD = "{\"event\":\"payment.succeeded\",\"id\":\"evt_1\"}";

    @Autowired private MockMvc mockMvc;

    private static String hmacHex(String payload, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : digest) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    @Test
    void validSignatureIsAccepted() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", hmacHex(PAYLOAD, SECRET))
                        .content(PAYLOAD))
                .andExpect(status().isOk());
    }

    @Test
    void wrongSignatureIsRejected() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", hmacHex(PAYLOAD, "not-the-secret"))
                        .content(PAYLOAD))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void missingSignatureIsRejected() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(PAYLOAD))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tamperedBodyIsRejected() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", hmacHex(PAYLOAD, SECRET))
                        .content("{\"event\":\"payment.succeeded\",\"id\":\"evt_2\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void malformedSignatureIsRejected() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", "zzzz-not-hex")
                        .content(PAYLOAD))
                .andExpect(status().isUnauthorized());
    }
}
