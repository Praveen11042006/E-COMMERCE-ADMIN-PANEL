package com.examly.springapp.controller;

import com.examly.springapp.dto.PaymentRequest;
import com.examly.springapp.dto.RefundRequest;
import com.examly.springapp.model.Order;
import com.examly.springapp.model.Payment;
import com.examly.springapp.service.AuditService;
import com.examly.springapp.service.OrderService;
import com.examly.springapp.service.PaymentService;
import com.examly.springapp.utils.JwtUtil;
import com.examly.springapp.utils.WebhookSignatureVerifier;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Payment, invoice, refund and webhook endpoints.
 *
 * <p>Ownership is enforced: a USER may only pay / view invoices for their OWN
 * orders, identified from the JWT (never from a client-supplied userId).
 * Refunds are ADMIN-only. The webhook is authenticated by its HMAC signature
 * instead of a JWT, and is unavailable unless a shared secret is configured.
 */
@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final OrderService orderService;
    private final JwtUtil jwtUtil;
    private final AuditService auditService;

    /** Shared secret for provider webhooks; blank disables the endpoint (503). */
    @Value("${payment.webhook.secret:}")
    private String webhookSecret;

    @PostMapping
    public ResponseEntity<Payment> pay(@Valid @RequestBody PaymentRequest req,
                                       @RequestHeader("Authorization") String authHeader,
                                       @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        Order order = orderService.getOrderById(req.getOrderId());
        enforceOwnership(order, authHeader);
        // A key in the body takes precedence over the header when both are sent.
        String key = StringUtils.hasText(req.getIdempotencyKey())
                ? req.getIdempotencyKey()
                : idempotencyKey;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(paymentService.pay(req.getOrderId(), req.getMethod(), key));
    }

    @GetMapping("/order/{orderId}")
    public ResponseEntity<List<Payment>> byOrder(@PathVariable Long orderId,
                                                 @RequestHeader("Authorization") String authHeader) {
        Order order = orderService.getOrderById(orderId);
        enforceOwnership(order, authHeader);
        return ResponseEntity.ok(paymentService.getPaymentsForOrder(orderId));
    }

    @GetMapping("/invoice/{orderId}")
    public ResponseEntity<Map<String, Object>> invoice(@PathVariable Long orderId,
                                                       @RequestHeader("Authorization") String authHeader) {
        Order order = orderService.getOrderById(orderId);
        enforceOwnership(order, authHeader);
        return ResponseEntity.ok(paymentService.buildInvoice(orderId));
    }

    /** ADMIN: refund all or part of an accepted payment. */
    @PostMapping("/{paymentId}/refund")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Payment> refund(@PathVariable Long paymentId,
                                          @Valid @RequestBody RefundRequest req) {
        Payment refunded = paymentService.refund(paymentId, req.getAmount());
        String details = "Refund " + req.getAmount().toPlainString()
                + " (status " + refunded.getStatus() + ")"
                + (StringUtils.hasText(req.getReason()) ? ": " + req.getReason().trim() : "");
        auditService.logCurrentUser("PAYMENT_REFUND", "Payment", paymentId, details);
        return ResponseEntity.ok(refunded);
    }

    /**
     * Provider webhook (Phase 23-D): authenticated by an HMAC-SHA256 signature
     * over the raw body, not by a JWT.
     *
     * <p>Returns 503 when no shared secret is configured, so the endpoint is
     * inert until an operator deliberately enables it. Nothing is mutated here:
     * mapping provider events onto payment state needs a real provider contract
     * and remains a documented integration task.
     */
    @PostMapping("/webhook")
    public ResponseEntity<Map<String, Object>> webhook(
            @RequestBody(required = false) String payload,
            @RequestHeader(value = "X-Payment-Signature", required = false) String signature) {
        if (!StringUtils.hasText(webhookSecret)) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("message", "Payment webhook is not configured"));
        }

        byte[] body = payload == null ? new byte[0] : payload.getBytes(StandardCharsets.UTF_8);
        if (!WebhookSignatureVerifier.isValid(body, signature, webhookSecret)) {
            auditService.log("payment-provider", "PAYMENT_WEBHOOK", "Payment", null,
                    "FAILURE", "Invalid webhook signature");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid signature"));
        }

        return ResponseEntity.ok(Map.of("received", true));
    }

    /** USER may only access their own orders; ADMIN may access any. */
    private void enforceOwnership(Order order, String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        }
        String token = authHeader.substring(7);
        if (!jwtUtil.validateToken(token)) {
            throw new org.springframework.security.access.AccessDeniedException("Invalid token");
        }
        // Phase 23-FIX (M4): use the authority SecurityContext holds, which
        // JwtAuthFilter derives from the database when the account exists. A
        // demoted administrator is therefore denied cross-order access at once
        // instead of relying on the role claim inside the token.
        if (isAdmin()) return;
        Long userId = jwtUtil.extractUserId(token);
        if (userId == null || !userId.equals(order.getUserId())) {
            throw new org.springframework.security.access.AccessDeniedException("Not your order");
        }
    }

    private boolean isAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }
}
