package com.examly.springapp.utils;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Phase 23-FIX (M5): forwarding headers must not be trusted from an
 * untrusted peer.
 *
 * <p>If {@code X-Forwarded-For} were honoured unconditionally, any caller
 * could pick a new value per request and the per-IP login throttle would be
 * bypassed entirely: credential stuffing would look like one attempt per
 * "client". These tests pin the resolver's contract; no Spring context is
 * needed.
 */
public class ClientIpResolverTest {

    private static HttpServletRequest request(String remoteAddr, String forwardedFor) {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRemoteAddr()).thenReturn(remoteAddr);
        when(request.getHeader("X-Forwarded-For")).thenReturn(forwardedFor);
        return request;
    }

    @Test
    void spoofedForwardedForFromAnUntrustedPeerIsIgnored() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,::1");
        HttpServletRequest request = request("203.0.113.9", "198.51.100.7");

        assertEquals("203.0.113.9", resolver.resolve(request),
                "an untrusted peer cannot choose its own throttling bucket");
    }

    @Test
    void directRequestWithNoForwardedForUsesThePeerAddress() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,::1");
        assertEquals("203.0.113.9", resolver.resolve(request("203.0.113.9", null)));
    }

    @Test
    void trustedProxyHonoursTheRightmostUntrustedHop() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,::1");
        // The client forged "1.2.3.4"; the nearest proxy appended the real
        // client "198.51.100.7" last.
        assertEquals("198.51.100.7",
                resolver.resolve(request("127.0.0.1", "1.2.3.4, 198.51.100.7")));
    }

    @Test
    void chainOfTrustedProxiesIsSkipped() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,10.0.0.0/8");
        assertEquals("1.1.1.1",
                resolver.resolve(request("127.0.0.1", "1.1.1.1, 10.0.0.5")));
    }

    @Test
    void blankOrMalformedForwardedForFallsBackToThePeer() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1");
        assertEquals("127.0.0.1", resolver.resolve(request("127.0.0.1", " , ,")));
        assertEquals("127.0.0.1", resolver.resolve(request("127.0.0.1", "   ")));
    }

    @Test
    void ipv4CidrsAreSupported() {
        ClientIpResolver resolver = new ClientIpResolver("10.0.0.0/8");
        assertTrue(resolver.isTrusted("10.1.2.3"));
        assertFalse(resolver.isTrusted("11.0.0.1"));
        assertFalse(resolver.isTrusted("10.0.0.256"), "an invalid octet is never trusted");
    }

    @Test
    void ipv4MappedAndBracketedAddressesAreNormalised() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1");
        assertTrue(resolver.isTrusted("::ffff:127.0.0.1"));
        assertTrue(resolver.isTrusted("[127.0.0.1]"));
        assertTrue(resolver.isTrusted("127.0.0.1%eth0"));
    }

    @Test
    void loopbackIpv6IsTrustedByDefaultConfig() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,::1");
        assertTrue(resolver.isTrusted("::1"));
        assertFalse(resolver.isTrusted("::2"));
    }

    @Test
    void nullRequestAndMissingPeerNeverThrow() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1");
        assertEquals("unknown", resolver.resolve(null));
        assertEquals("unknown", resolver.resolve(request(null, "1.2.3.4")));
    }

    @Test
    void defaultTrustsOnlyLoopback() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1,::1");
        assertFalse(resolver.isTrusted("203.0.113.9"));
        assertTrue(resolver.isTrusted("127.0.0.1"));
    }
}
