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
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 23-FIX (M4): authorization uses the role stored with the account,
 * not the {@code role} claim baked into the token.
 *
 * <p>Without this, an administrator who is demoted (or an account that is
 * disabled) keeps ADMIN authority until the token expires — up to one hour of
 * unearned access. {@code /auth/register/admin} is ADMIN-only, so it is a
 * safe probe: a granted request reaches bean validation (400/201), never 403.
 */
@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
public class JwtRoleAuthorityTest {

    private static final String ADMIN_BODY =
            "{\"name\":\"Probe\",\"email\":\"probe@example.com\",\"password\":\"Str0ng!Passw0rd\"}";

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtUtil jwtUtil;

    @BeforeEach
    void clean() {
        userRepository.deleteAll();
    }

    private User account(String email, Role role, boolean active) {
        User user = new User();
        user.setEmail(email);
        user.setName("Test");
        // The hash is never compared here; only presence matters.
        user.setPassword("$2a$10$notARealHashNotARealHashNotARealHashNotARealHa");
        user.setRole(role);
        user.setActive(active);
        user.setCreatedAt(LocalDateTime.now());
        return userRepository.save(user);
    }

    @Test
    void demotedAdminLosesAdminAuthorityImmediately() throws Exception {
        account("demoted@example.com", Role.USER, true);
        // Token still claims ADMIN from before the demotion.
        String token = jwtUtil.generateToken("demoted@example.com", "ADMIN", 1L);

        mockMvc.perform(post("/auth/register/admin")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ADMIN_BODY))
                .andExpect(status().isForbidden());
    }

    @Test
    void promotedUserGainsAdminAuthorityWithoutANewToken() throws Exception {
        account("promoted@example.com", Role.ADMIN, true);
        // Token still claims USER from before the promotion.
        String token = jwtUtil.generateToken("promoted@example.com", "USER", 2L);

        mockMvc.perform(post("/auth/register/admin")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ADMIN_BODY))
                .andExpect(status().isCreated());
    }

    @Test
    void deactivatedAccountLosesAccessImmediately() throws Exception {
        account("disabled@example.com", Role.ADMIN, false);
        String token = jwtUtil.generateToken("disabled@example.com", "ADMIN", 3L);

        // No authentication is established, so the request is unauthenticated.
        mockMvc.perform(post("/auth/register/admin")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ADMIN_BODY))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenWithoutAnAccountRowFallsBackToItsClaimRole() throws Exception {
        // Documented limitation: owner-scoped stateless tokens for identities
        // with no account row keep their claim role.
        String token = jwtUtil.generateToken("stateless@example.com", "ADMIN", 4L);

        mockMvc.perform(post("/auth/register/admin")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ADMIN_BODY))
                .andExpect(status().isCreated());
    }

    @Test
    void invalidTokenIsNotAuthenticated() throws Exception {
        mockMvc.perform(post("/auth/register/admin")
                        .header("Authorization", "Bearer not.a.valid.token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ADMIN_BODY))
                .andExpect(status().isUnauthorized());
    }
}
