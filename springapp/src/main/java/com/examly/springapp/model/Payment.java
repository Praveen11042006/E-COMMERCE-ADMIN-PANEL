package com.examly.springapp.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Payment record. Uses a MOCK payment provider (no real financial credentials).
 *
 * <p>Status transitions:
 * {@code PENDING -> SUCCESS | FAILED}, and for an accepted payment
 * {@code SUCCESS -> PARTIALLY_REFUNDED -> REFUNDED} (Phase 23-D).
 *
 * <p>{@code amount} keeps the original {@code double} column for backward
 * compatibility with existing data and JSON contracts. New refund bookkeeping
 * uses the exact {@link BigDecimal} {@code refundedAmount} column so partial
 * refunds never accumulate binary rounding error.
 */
@Entity
// Phase 9: index for payment lookups by order (findByOrderId runs on every payment + invoice request).
@Table(name = "payments", indexes = {
        @Index(name = "idx_payments_order_id", columnList = "order_id")
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long orderId;

    @Column(nullable = false)
    private double amount;

    /** MOCK for development. */
    private String method;

    /** PENDING | SUCCESS | FAILED | PARTIALLY_REFUNDED | REFUNDED */
    private String status;

    private String transactionRef;

    private String invoiceNumber;

    private LocalDateTime createdAt;

    /**
     * Client-supplied idempotency key (Phase 23-D). Unique when present; a
     * retry with the same key returns the payment already recorded instead of
     * charging the order again.
     */
    @Column(length = 128, unique = true)
    private String idempotencyKey;

    /**
     * Exact amount already refunded (Phase 23-D). {@code null} on rows created
     * before this column existed, which is read as zero.
     */
    @Column(precision = 12, scale = 2)
    private BigDecimal refundedAmount;
}
