package com.examly.springapp.config;

import com.examly.springapp.model.Role;
import com.examly.springapp.model.User;
import com.examly.springapp.repository.UserRepository;
import com.examly.springapp.utils.PasswordPolicy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.regex.Pattern;

/**
 * Creates the FIRST administrator account from environment variables
 * (Phase 23-B), closing the "how does a fresh deployment get an admin" gap
 * without ever shipping a default credential.
 *
 * <p>Safety properties:
 * <ul>
 *   <li>Disabled unless {@code app.bootstrap.admin.enabled=true}
 *       ({@code BOOTSTRAP_ADMIN_ENABLED}).</li>
 *   <li>Does nothing when an ADMIN already exists — it can never overwrite,
 *       reset or re-enable an existing account, and it cannot be used to
 *       re-create an admin after the first one exists.</li>
 *   <li>Refuses to start when enabled with a blank e-mail/password or a
 *       password that does not meet {@link PasswordPolicy}; failing fast is
 *       safer than silently starting without an admin.</li>
 *   <li>The password is read from the environment, hashed with BCrypt and is
 *       never logged.</li>
 * </ul>
 */
@Component
@ConditionalOnProperty(name = "app.bootstrap.admin.enabled", havingValue = "true")
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@(.+)$");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String name;

    public AdminBootstrapRunner(UserRepository userRepository,
                                PasswordEncoder passwordEncoder,
                                @Value("${app.bootstrap.admin.email:}") String email,
                                @Value("${app.bootstrap.admin.password:}") String password,
                                @Value("${app.bootstrap.admin.name:Initial Administrator}") String name) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
        this.name = name;
    }

    @Override
    public void run(ApplicationArguments args) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);

        if (normalizedEmail.isBlank()) {
            throw new IllegalStateException(
                    "Admin bootstrap is enabled but app.bootstrap.admin.email is blank");
        }
        if (!EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            throw new IllegalStateException(
                    "Admin bootstrap is enabled but app.bootstrap.admin.email is not a valid address");
        }
        if (password == null || password.isBlank()) {
            throw new IllegalStateException(
                    "Admin bootstrap is enabled but app.bootstrap.admin.password is blank");
        }
        PasswordPolicy.requireValid(password);

        if (userRepository.countByRole(Role.ADMIN) > 0) {
            log.info("Admin bootstrap skipped: an administrator account already exists");
            return;
        }

        User admin = new User();
        admin.setName(name == null || name.isBlank() ? "Initial Administrator" : name.trim());
        admin.setEmail(normalizedEmail);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setRole(Role.ADMIN);
        admin.setActive(true);
        admin.setCreatedAt(LocalDateTime.now());
        userRepository.save(admin);

        // Deliberately logs only the address — never the password or its hash.
        log.info("Admin bootstrap created the first administrator account for {}", normalizedEmail);
    }
}
