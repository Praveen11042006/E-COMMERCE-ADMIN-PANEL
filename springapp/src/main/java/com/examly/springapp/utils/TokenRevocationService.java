package com.examly.springapp.utils;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Bounded in-memory deny-list of revoked JWT ids ({@code jti}) — Phase 23-C.
 *
 * <p>Tokens stay stateless: a logout records the token's id until its own
 * expiry, and {@link JwtAuthFilter} refuses to authenticate a revoked id.
 * Entries are therefore only needed for at most one token lifetime
 * ({@code jwt.expirationMs}, 1 hour by default).
 *
 * <p>Memory is bounded (default 50 000 ids, {@code security.jwt.max-revoked-tokens}):
 * expired entries are swept whenever the map is full; if it is still full the
 * entry closest to its natural expiry is dropped, which bounds memory while
 * keeping the newest revocations effective. No credential material (token, e-mail
 * or role) is stored — only the opaque id and an expiry timestamp.
 *
 * <p>LIMITATION: like the login rate limiter this is per JVM. With several
 * replicas a logout only affects the instance that handled it; a shared store
 * (e.g. Redis) would be required for fleet-wide revocation.
 */
@Component
public class TokenRevocationService {

    private static final Logger log = LoggerFactory.getLogger(TokenRevocationService.class);

    private final int maxEntries;

    /** token id -> epoch millis at which the token expires naturally. */
    private final Map<String, Long> revokedUntil = new HashMap<>();

    public TokenRevocationService(
            @Value("${security.jwt.max-revoked-tokens:50000}") int maxEntries) {
        this.maxEntries = Math.max(1, maxEntries);
    }

    /** Records that {@code tokenId} must not be accepted before {@code expiresAtMillis}. */
    public synchronized void revoke(String tokenId, Long expiresAtMillis) {
        if (tokenId == null || tokenId.isBlank() || expiresAtMillis == null) {
            return;
        }
        long now = System.currentTimeMillis();
        if (expiresAtMillis <= now) {
            // Already expired: the JWT parser rejects it without help.
            return;
        }
        sweepExpired(now);
        if (revokedUntil.size() >= maxEntries) {
            dropEarliestExpiry();
        }
        revokedUntil.put(tokenId, expiresAtMillis);
    }

    /** True when the id was revoked and its token has not expired yet. */
    public synchronized boolean isRevoked(String tokenId) {
        if (tokenId == null || tokenId.isBlank()) {
            return false;
        }
        Long until = revokedUntil.get(tokenId);
        if (until == null) {
            return false;
        }
        if (until <= System.currentTimeMillis()) {
            revokedUntil.remove(tokenId);
            return false;
        }
        return true;
    }

    /** Visible for tests: current number of tracked ids. */
    public synchronized int trackedCount() {
        return revokedUntil.size();
    }

    private void sweepExpired(long now) {
        Iterator<Map.Entry<String, Long>> it = revokedUntil.entrySet().iterator();
        while (it.hasNext()) {
            if (it.next().getValue() <= now) {
                it.remove();
            }
        }
    }

    private void dropEarliestExpiry() {
        String oldestKey = null;
        long oldest = Long.MAX_VALUE;
        for (Map.Entry<String, Long> entry : revokedUntil.entrySet()) {
            if (entry.getValue() < oldest) {
                oldest = entry.getValue();
                oldestKey = entry.getKey();
            }
        }
        if (oldestKey != null) {
            revokedUntil.remove(oldestKey);
            log.warn("JWT revocation list is full; dropped the entry closest to expiry");
        }
    }
}
