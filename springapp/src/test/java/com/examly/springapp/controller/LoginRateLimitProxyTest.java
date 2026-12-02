package com.examly.springapp.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 23-FIX (M5): a direct caller cannot escape the per-IP login throttle
 * by sending a different {@code X-Forwarded-For} on every attempt.
 *
 * <p>Per-IP failures are capped at 2 here, while the per-email cap is raised
 * to 50 so only the IP bucket can trigger. A fresh e-mail per attempt keeps
 * the email bucket empty, which isolates the behaviour under test.
 */
@SpringBootTest(properties = {
        "security.login.max-failed-attempts=50",
        "security.login.max-failed-attempts-per-ip=2",
        "security.login.window-seconds=900",
        "security.login.lockout-seconds=900",
        "security.proxy.trusted-proxies=127.0.0.1"
})
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
public class LoginRateLimitProxyTest {

    @Autowired
    private MockMvc mockMvc;

    private static String body(String email) {
        return "{\"email\":\"" + email + "\",\"password\":\"WrongPassword1!\"}";
    }

    @Test
    void untrustedPeerCannotEvadeTheIpThrottleWithForwardedFor() throws Exception {
        // Same real peer, a different (spoofed) forwarding header per attempt.
        for (int i = 0; i < 2; i++) {
            final String forwardedFor = "198.51.100." + (i + 1);
            mockMvc.perform(post("/auth/login")
                            .with(request -> {
                                request.setRemoteAddr("203.0.113.9");
                                request.addHeader("X-Forwarded-For", forwardedFor);
                                return request;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("attacker" + i + "@example.com")))
                    .andExpect(status().isUnauthorized());
        }

        // The third attempt is throttled: spoofing did not reset the bucket.
        mockMvc.perform(post("/auth/login")
                        .with(request -> {
                            request.setRemoteAddr("203.0.113.9");
                            request.addHeader("X-Forwarded-For", "198.51.100.99");
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("attacker9@example.com")))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void trustedProxyForwardedForSelectsTheClientBucket() throws Exception {
        // MockMvc's default peer is 127.0.0.1, the configured trusted proxy,
        // so the forwarded header names the real client.
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/auth/login")
                            .with(request -> {
                                request.addHeader("X-Forwarded-For", "198.51.100.7");
                                return request;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("behindproxy" + i + "@example.com")))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/auth/login")
                        .with(request -> {
                            request.addHeader("X-Forwarded-For", "198.51.100.7");
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("behindproxy9@example.com")))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void aDifferentTrustedClientGetsItsOwnBucket() throws Exception {
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/auth/login")
                            .with(request -> {
                                request.addHeader("X-Forwarded-For", "198.51.100.20");
                                return request;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("clienta" + i + "@example.com")))
                    .andExpect(status().isUnauthorized());
        }

        // A second real client behind the same proxy is not punished.
        mockMvc.perform(post("/auth/login")
                        .with(request -> {
                            request.addHeader("X-Forwarded-For", "198.51.100.21");
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("clientb@example.com")))
                .andExpect(status().isUnauthorized());
    }
}
