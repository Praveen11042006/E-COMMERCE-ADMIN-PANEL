package com.examly.springapp.config;

import com.examly.springapp.model.Role;
import com.examly.springapp.model.User;
import com.examly.springapp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Phase 23-B: the first-admin bootstrap must be opt-in and run at most once. */
public class AdminBootstrapRunnerTest {

    private final PasswordEncoder encoder = new BCryptPasswordEncoder();

    private AdminBootstrapRunner runner(UserRepository repo, String email, String password) {
        return new AdminBootstrapRunner(repo, encoder, email, password, "Initial Administrator");
    }

    @Test
    void createsTheFirstAdminWhenNoneExists() {
        UserRepository repo = mock(UserRepository.class);
        when(repo.countByRole(Role.ADMIN)).thenReturn(0L);

        runner(repo, "Owner@Example.com", "Str0ng!Pass").run(null);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(repo).save(saved.capture());
        User admin = saved.getValue();
        assertEquals("owner@example.com", admin.getEmail());
        assertEquals(Role.ADMIN, admin.getRole());
        assertTrue(admin.isActive());
        assertNotEquals("Str0ng!Pass", admin.getPassword(), "the password must be hashed");
        assertTrue(encoder.matches("Str0ng!Pass", admin.getPassword()));
    }

    @Test
    void doesNothingWhenAnAdminAlreadyExists() {
        UserRepository repo = mock(UserRepository.class);
        when(repo.countByRole(Role.ADMIN)).thenReturn(1L);

        runner(repo, "owner@example.com", "Str0ng!Pass").run(null);

        verify(repo, never()).save(any());
    }

    @Test
    void refusesToRunWithAWeakPassword() {
        UserRepository repo = mock(UserRepository.class);
        when(repo.countByRole(Role.ADMIN)).thenReturn(0L);

        assertThrows(IllegalStateException.class,
                () -> runner(repo, "owner@example.com", "password").run(null));
        verify(repo, never()).save(any());
    }

    @Test
    void refusesToRunWithABlankEmail() {
        UserRepository repo = mock(UserRepository.class);
        assertThrows(IllegalStateException.class,
                () -> runner(repo, "  ", "Str0ng!Pass").run(null));
        verify(repo, never()).save(any());
    }

    @Test
    void refusesToRunWithAnInvalidEmail() {
        UserRepository repo = mock(UserRepository.class);
        assertThrows(IllegalStateException.class,
                () -> runner(repo, "not-an-email", "Str0ng!Pass").run(null));
        verify(repo, never()).save(any());
    }

    @Test
    void refusesToRunWithABlankPassword() {
        UserRepository repo = mock(UserRepository.class);
        when(repo.findByEmail("owner@example.com")).thenReturn(Optional.empty());
        assertThrows(IllegalStateException.class,
                () -> runner(repo, "owner@example.com", "").run(null));
        verify(repo, never()).save(any());
    }
}
