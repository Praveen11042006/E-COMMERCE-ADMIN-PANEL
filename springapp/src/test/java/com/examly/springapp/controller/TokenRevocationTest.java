package com.examly.springapp.controller;

import com.examly.springapp.model.Role;
import com.examly.springapp.model.User;
import com.examly.springapp.repository.UserRepository;
import com.examly.springapp.utils.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 23-C: a revoked token and a deactivated account must both stop working
 * immediately, while an ordinary token keeps working.
 */
@SpringBootTest
@AutoConfigureMockMvc
public class TokenRevocationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private User active;
    private User inactive;

    @BeforeEach
    void setup() {
        userRepository.deleteAll();
        active = saveUser("session-active@auth.test", true);
        inactive = saveUser("session-inactive@auth.test", false);
    }

    private User saveUser(String email, boolean isActive) {
        User u = new User();
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("Str0ng!Pass"));
        u.setName("Session User");
        u.setRole(Role.USER);
        u.setActive(isActive);
        u.setCreatedAt(LocalDateTime.now());
        return userRepository.save(u);
    }

    @Test
    void activeUserTokenIsAccepted() throws Exception {
        String token = jwtUtil.generateToken(active.getEmail(), "USER", active.getId());
        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void logoutRevokesTheTokenImmediately() throws Exception {
        String token = jwtUtil.generateToken(active.getEmail(), "USER", active.getId());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loggingOutTwiceStillAnswersOk() throws Exception {
        String token = jwtUtil.generateToken(active.getEmail(), "USER", active.getId());
        mockMvc.perform(post("/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(post("/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void logoutWithoutTokenIsHarmless() throws Exception {
        mockMvc.perform(post("/auth/logout")).andExpect(status().isOk());
    }

    @Test
    void deactivatedAccountTokenIsRejected() throws Exception {
        String token = jwtUtil.generateToken(inactive.getEmail(), "USER", inactive.getId());
        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deactivatingAnAccountInvalidatesAnAlreadyIssuedToken() throws Exception {
        String token = jwtUtil.generateToken(active.getEmail(), "USER", active.getId());
        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        active.setActive(false);
        userRepository.save(active);

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }
}
