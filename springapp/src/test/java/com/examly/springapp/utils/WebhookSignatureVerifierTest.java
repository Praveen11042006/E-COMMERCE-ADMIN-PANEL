package com.examly.springapp.utils;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

/** Phase 23-D: unit coverage for the HMAC helper, including failure modes. */
public class WebhookSignatureVerifierTest {

    private static final String SECRET = "unit-test-secret-value";
    private static final byte[] BODY = "{\"a\":1}".getBytes(StandardCharsets.UTF_8);

    @Test
    void validSignatureVerifies() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        assertTrue(WebhookSignatureVerifier.isValid(BODY, signature, SECRET));
        assertTrue(WebhookSignatureVerifier.isValid(BODY, signature.toUpperCase(), SECRET),
                "hex comparison must accept upper case");
    }

    @Test
    void blankSecretNeverValidates() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        assertFalse(WebhookSignatureVerifier.isValid(BODY, signature, ""));
        assertFalse(WebhookSignatureVerifier.isValid(BODY, signature, null));
    }

    @Test
    void missingOrMalformedSignatureNeverValidates() {
        assertFalse(WebhookSignatureVerifier.isValid(BODY, null, SECRET));
        assertFalse(WebhookSignatureVerifier.isValid(BODY, "", SECRET));
        assertFalse(WebhookSignatureVerifier.isValid(BODY, "abc", SECRET), "odd length");
        assertFalse(WebhookSignatureVerifier.isValid(BODY, "zz", SECRET), "not hex");
    }

    @Test
    void differentPayloadDoesNotValidate() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        byte[] other = "{\"a\":2}".getBytes(StandardCharsets.UTF_8);
        assertFalse(WebhookSignatureVerifier.isValid(other, signature, SECRET));
    }

    @Test
    void differentSecretDoesNotValidate() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        assertFalse(WebhookSignatureVerifier.isValid(BODY, signature, "another-secret"));
    }
}
