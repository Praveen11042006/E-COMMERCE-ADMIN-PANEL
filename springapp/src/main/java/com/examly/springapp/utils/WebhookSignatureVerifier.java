package com.examly.springapp.utils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Verifies an HMAC-SHA256 signature over a raw webhook body (Phase 23-D).
 *
 * <p>Provider-neutral: the caller supplies the shared secret and the hex
 * signature from the request header. Comparison uses
 * {@link MessageDigest#isEqual(byte[], byte[])} so it does not leak the
 * position of the first differing byte (timing attack).
 *
 * <p>Every failure mode (missing secret, missing/odd-length/non-hex signature,
 * algorithm unavailable) returns {@code false}; nothing is thrown and the
 * expected signature is never logged or echoed.
 */
public final class WebhookSignatureVerifier {

    public static final String ALGORITHM = "HmacSHA256";

    private WebhookSignatureVerifier() {
    }

    /** Computes the lowercase hex HMAC-SHA256 of {@code payload}. */
    public static String sign(byte[] payload, String secret) {
        if (payload == null || secret == null || secret.isBlank()) {
            throw new IllegalArgumentException("payload and secret are required");
        }
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM));
            return toHex(mac.doFinal(payload));
        } catch (Exception e) {
            throw new IllegalStateException("Unable to compute webhook signature", e);
        }
    }

    /** True only when {@code signatureHex} is the exact HMAC of {@code payload}. */
    public static boolean isValid(byte[] payload, String signatureHex, String secret) {
        if (payload == null || secret == null || secret.isBlank()
                || signatureHex == null || signatureHex.isBlank()) {
            return false;
        }
        String provided = signatureHex.trim();
        byte[] providedBytes = fromHex(provided);
        if (providedBytes == null) {
            return false;
        }
        byte[] expected;
        try {
            expected = fromHex(sign(payload, secret));
        } catch (RuntimeException e) {
            return false;
        }
        return expected != null && MessageDigest.isEqual(expected, providedBytes);
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(Character.forDigit((b >> 4) & 0xF, 16));
            sb.append(Character.forDigit(b & 0xF, 16));
        }
        return sb.toString();
    }

    /** Parses lowercase/uppercase hex; returns {@code null} for any invalid input. */
    private static byte[] fromHex(String hex) {
        if (hex.length() % 2 != 0) {
            return null;
        }
        byte[] out = new byte[hex.length() / 2];
        for (int i = 0; i < out.length; i++) {
            int hi = Character.digit(hex.charAt(i * 2), 16);
            int lo = Character.digit(hex.charAt(i * 2 + 1), 16);
            if (hi < 0 || lo < 0) {
                return null;
            }
            out[i] = (byte) ((hi << 4) | lo);
        }
        return out;
    }
}
