package com.examly.springapp.utils;

import com.examly.springapp.model.User;
import com.examly.springapp.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.Optional;

/**
 * Turns a valid Bearer JWT into an authenticated SecurityContext.
 *
 * <p>Phase 23-C additions:
 * <ul>
 *   <li>A revoked token id (recorded by {@code POST /auth/logout}) is refused,
 *       so logging out invalidates the token immediately.</li>
 *   <li>A token whose account exists but is deactivated is refused at once.</li>
 * </ul>
 *
 * <p>Phase 23-FIX (M4): when the account exists, its <b>stored</b> role is what
 * gets granted — not the {@code role} claim baked into the token. A demoted
 * administrator therefore loses ADMIN authority immediately instead of keeping
 * it until the token expires.
 *
 * <p>LIMITATION: tokens for addresses with no row in this database are still
 * accepted with their claim role, because the API is stateless and owner-scoped
 * tokens are minted for identities that never create an account. Deleting a user
 * therefore does not revoke an existing token; the 1-hour expiry (or a logout)
 * is the bound.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final TokenRevocationService tokenRevocationService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtUtil jwtUtil,
                         TokenRevocationService tokenRevocationService,
                         UserRepository userRepository) {
        this.jwtUtil = jwtUtil;
        this.tokenRevocationService = tokenRevocationService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            try {
                if (jwtUtil.validateToken(token) && !isRevoked(token)) {
                    String email = jwtUtil.extractEmail(token);
                    String claimRole = jwtUtil.extractRole(token);

                    if (email != null && claimRole != null
                            && SecurityContextHolder.getContext().getAuthentication() == null) {
                        Optional<User> account = userRepository.findByEmail(email);
                        if (account.isEmpty()) {
                            // Stateless token for an identity outside this database.
                            authenticate(email, claimRole);
                        } else if (account.get().isActive()) {
                            // Database is authoritative for the granted role.
                            User user = account.get();
                            String dbRole = user.getRole() != null
                                    ? user.getRole().name()
                                    : claimRole;
                            authenticate(email, dbRole);
                        }
                        // Inactive account: no authentication is set -> 401.
                    }
                }
            } catch (Exception e) {
                // Invalid token — do not set authentication; Spring Security will return 401
            }
        }

        filterChain.doFilter(request, response);
    }

    private void authenticate(String email, String role) {
        UsernamePasswordAuthenticationToken authToken =
                new UsernamePasswordAuthenticationToken(
                        email,
                        null,
                        Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + role))
                );
        SecurityContextHolder.getContext().setAuthentication(authToken);
    }

    /** True when the token id was revoked by a logout that has not yet expired. */
    private boolean isRevoked(String token) {
        String tokenId = jwtUtil.extractTokenId(token);
        return tokenId != null && tokenRevocationService.isRevoked(tokenId);
    }
}
