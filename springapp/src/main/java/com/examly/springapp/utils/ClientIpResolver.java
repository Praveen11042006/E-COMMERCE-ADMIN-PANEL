package com.examly.springapp.utils;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Resolves the client IP used for per-IP throttling (Phase 23-FIX / M5).
 *
 * <p>Forwarding headers are attacker-controlled: anyone can send
 * {@code X-Forwarded-For: 1.2.3.4} and, if the value is trusted unconditionally,
 * every request looks like a new client and the login rate limit is defeated.
 *
 * <p>Policy:
 * <ul>
 *   <li>The <em>direct peer</em> ({@code getRemoteAddr()}) is the only trusted
 *       fact. The application runs with {@code server.forward-headers-strategy=none}
 *       so that address is never rewritten from a header.</li>
 *   <li>{@code X-Forwarded-For} is read <b>only</b> when that peer matches
 *       {@code security.proxy.trusted-proxies} (exact IPs or IPv4 CIDRs; default
 *       loopback only).</li>
 *   <li>When the peer is trusted, the chain is walked from right to left and the
 *       first hop that is not itself a trusted proxy is returned — the entry the
 *       nearest trusted proxy actually saw. Values further left are ignored
 *       because a client can forge them.</li>
 *   <li>Any malformed, blank or unparseable input falls back to the peer address;
 *       nothing throws.</li>
 * </ul>
 *
 * <p>The default trusts nothing but loopback, so a directly reachable backend
 * ignores spoofed headers. A proxy deployment must list its proxy addresses
 * (for the bundled compose stack, the private network: {@code 172.16.0.0/12}).
 */
@Component
public class ClientIpResolver {

    private final List<Rule> rules;

    public ClientIpResolver(
            @Value("${security.proxy.trusted-proxies:127.0.0.1,::1}") String trustedProxies) {
        this.rules = parseRules(trustedProxies);
    }

    /** The client address to use for throttling; never null. */
    public String resolve(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String peer = normalize(request.getRemoteAddr());
        if (peer.isEmpty()) {
            return "unknown";
        }
        if (!isTrusted(peer)) {
            // Direct (or unknown) peer: forwarding headers are not trusted at all.
            return peer;
        }

        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor == null || forwardedFor.isBlank()) {
            return peer;
        }

        String[] hops = forwardedFor.split(",");
        for (int i = hops.length - 1; i >= 0; i--) {
            String hop = normalize(hops[i]);
            if (hop.isEmpty()) {
                continue;
            }
            if (!isTrusted(hop)) {
                return hop;
            }
        }
        // Every hop is a trusted proxy (or the header was empty of usable values).
        return peer;
    }

    /** Visible for tests: whether an address matches the trusted-proxy config. */
    public boolean isTrusted(String address) {
        String ip = normalize(address);
        if (ip.isEmpty()) {
            return false;
        }
        Integer asInt = ipv4ToInt(ip);
        for (Rule rule : rules) {
            if (rule.prefix >= 0) {
                if (asInt == null) {
                    continue;
                }
                int mask = rule.prefix == 0 ? 0 : (0xFFFFFFFF << (32 - rule.prefix));
                if ((asInt & mask) == (rule.network & mask)) {
                    return true;
                }
            } else if (rule.exact != null && rule.exact.equals(ip)) {
                return true;
            }
        }
        return false;
    }

    private static List<Rule> parseRules(String config) {
        List<Rule> parsed = new ArrayList<>();
        if (config == null) {
            return parsed;
        }
        for (String raw : config.split(",")) {
            String entry = normalize(raw);
            if (entry.isEmpty()) {
                continue;
            }
            int slash = entry.indexOf('/');
            if (slash > 0) {
                Integer network = ipv4ToInt(entry.substring(0, slash));
                try {
                    int prefix = Integer.parseInt(entry.substring(slash + 1).trim());
                    if (network != null && prefix >= 0 && prefix <= 32) {
                        parsed.add(new Rule(network, prefix, null));
                    }
                } catch (NumberFormatException ignored) {
                    // Malformed CIDR: ignored, never trusted by accident.
                }
            } else {
                Integer network = ipv4ToInt(entry);
                if (network != null) {
                    parsed.add(new Rule(network, 32, null));
                } else {
                    // Exact non-IPv4 address (e.g. "::1").
                    parsed.add(new Rule(0, -1, entry));
                }
            }
        }
        return parsed;
    }

    /** Trims, lower-cases, drops IPv4-mapped prefixes, zone ids and brackets. */
    private static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim();
        if (value.isEmpty()) {
            return "";
        }
        if (value.startsWith("::ffff:")) {
            value = value.substring("::ffff:".length());
        }
        int zone = value.indexOf('%');
        if (zone > 0) {
            value = value.substring(0, zone);
        }
        if (value.length() > 1 && value.startsWith("[") && value.endsWith("]")) {
            value = value.substring(1, value.length() - 1);
        }
        return value.toLowerCase(Locale.ROOT);
    }

    /** Parses a dotted-quad IPv4 address; returns null for anything else. */
    private static Integer ipv4ToInt(String ip) {
        String[] parts = ip.split("\\.", -1);
        if (parts.length != 4) {
            return null;
        }
        int result = 0;
        for (String part : parts) {
            if (part.isEmpty() || part.length() > 3) {
                return null;
            }
            for (int i = 0; i < part.length(); i++) {
                if (!Character.isDigit(part.charAt(i))) {
                    return null;
                }
            }
            int octet = Integer.parseInt(part);
            if (octet < 0 || octet > 255) {
                return null;
            }
            result = (result << 8) | octet;
        }
        return result;
    }

    /** IPv4 network (prefix >= 0) or an exact address (prefix == -1). */
    private record Rule(int network, int prefix, String exact) {
    }
}
