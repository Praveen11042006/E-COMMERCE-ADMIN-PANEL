package com.examly.springapp.service;

import com.examly.springapp.exception.GlobalExceptionHandler.IdempotencyConflictException;
import com.examly.springapp.model.Order;
import com.examly.springapp.model.Payment;
import com.examly.springapp.repository.OrderRepository;
import com.examly.springapp.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/**
 * Phase 23-FIX (H1/M6): the lost idempotency-key race.
 *
 * <p>Two requests send the same key at once. The pre-check finds nothing for
 * both, so the second insert loses the unique constraint. The critical
 * guarantee is that the losing request never reads a payment row back inside
 * the failed transaction: after a failed flush Hibernate has marked the
 * transaction rollback-only, so a read there could either fail at commit or,
 * worse, return a payment that belongs to <em>another</em> order.
 *
 * <p>These are plain unit tests against a mocked repository: no Spring
 * context, no database, so the behaviour is deterministic and the exact
 * sequence of repository calls is observable.
 */
public class PaymentIdempotencyRaceTest {

    private static final Long ORDER_ID = 11L;
    private static final String KEY = "checkout-race-1";

    private PaymentRepository paymentRepository;
    private OrderRepository orderRepository;
    private PaymentService paymentService;
    private Order order;

    @BeforeEach
    void setup() {
        paymentRepository = mock(PaymentRepository.class);
        orderRepository = mock(OrderRepository.class);
        paymentService = new PaymentService(paymentRepository, orderRepository,
                new MockPaymentProvider());

        order = Order.builder()
                .customerName("Pat")
                .customerEmail("pat@example.com")
                .shippingAddress("1 Test St")
                .status("PENDING")
                .orderDate(LocalDateTime.now())
                .totalAmount(100.0)
                .userId(7L)
                .build();
        when(orderRepository.findByIdForUpdate(ORDER_ID)).thenReturn(Optional.of(order));
    }

    /**
     * The losing side of the race answers 409 and must NOT read the payment
     * back: a read after the failed flush would hand back another order's
     * payment (or fail at commit).
     */
    @Test
    void lostIdempotencyRaceAnswers409AndNeverReadsAnotherOrdersPayment() {
        // Pre-check found nothing (another request had not committed yet)...
        when(paymentRepository.findByIdempotencyKey(KEY)).thenReturn(Optional.empty());
        when(paymentRepository.findByOrderId(ORDER_ID)).thenReturn(List.of());
        // ...then the insert lost the unique constraint.
        when(paymentRepository.saveAndFlush(any(Payment.class)))
                .thenThrow(new DataIntegrityViolationException(
                        "Duplicate entry 'checkout-race-1' for key 'paymentIdempotencyKey'"));

        IdempotencyConflictException ex = assertThrows(IdempotencyConflictException.class,
                () -> paymentService.pay(ORDER_ID, "MOCK", KEY));

        // The key was looked up exactly once: no post-failure read happened.
        verify(paymentRepository, times(1)).findByIdempotencyKey(KEY);
        // The message carries no payment detail at all.
        assertEquals("Idempotency key is already in use", ex.getMessage());
        assertFalse(ex.getMessage().contains("INV-"));
        assertFalse(ex.getMessage().contains("MOCK-"));
    }

    /** The race loser creates no payment row for its order. */
    @Test
    void lostIdempotencyRaceCreatesNoSecondPayment() {
        when(paymentRepository.findByIdempotencyKey(KEY)).thenReturn(Optional.empty());
        when(paymentRepository.findByOrderId(ORDER_ID)).thenReturn(List.of());
        when(paymentRepository.saveAndFlush(any(Payment.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"));

        assertThrows(IdempotencyConflictException.class,
                () -> paymentService.pay(ORDER_ID, "MOCK", KEY));

        // Exactly one insert was attempted (the one that lost).
        verify(paymentRepository, times(1)).saveAndFlush(any(Payment.class));
    }

    /**
     * The client's retry lands on the replay path and receives its own
     * original payment — the normal idempotent behaviour is untouched by the
     * abort-and-409 policy.
     */
    @Test
    void retryAfterTheRaceReceivesTheOriginalPayment() {
        Payment original = Payment.builder()
                .id(501L)
                .orderId(ORDER_ID)
                .amount(100.0)
                .method("MOCK")
                .status("SUCCESS")
                .invoiceNumber("INV-2026-00011")
                .transactionRef("MOCK-ABC12345")
                .createdAt(LocalDateTime.now())
                .idempotencyKey(KEY)
                .build();
        when(paymentRepository.findByIdempotencyKey(KEY)).thenReturn(Optional.of(original));

        Payment replay = paymentService.pay(ORDER_ID, "MOCK", KEY);

        assertEquals(original.getId(), replay.getId());
        assertEquals("INV-2026-00011", replay.getInvoiceNumber());
        verify(paymentRepository, never()).saveAndFlush(any(Payment.class));
        verify(paymentRepository, never()).findByOrderId(anyLong());
    }

    /** A key that belongs to a different order is refused without any read. */
    @Test
    void keyClaimedByAnotherOrderIsRefusedBeforeAnyCharge() {
        Payment foreign = Payment.builder()
                .id(999L)
                .orderId(4242L)
                .amount(500.0)
                .method("MOCK")
                .status("SUCCESS")
                .invoiceNumber("INV-2026-04242")
                .transactionRef("MOCK-OTHER123")
                .createdAt(LocalDateTime.now())
                .idempotencyKey(KEY)
                .build();
        when(paymentRepository.findByIdempotencyKey(KEY)).thenReturn(Optional.of(foreign));

        IdempotencyConflictException ex = assertThrows(IdempotencyConflictException.class,
                () -> paymentService.pay(ORDER_ID, "MOCK", KEY));

        // Nothing about the other order's payment leaks in the message.
        assertFalse(ex.getMessage().contains("999"));
        assertFalse(ex.getMessage().contains("INV-2026-04242"));
        assertFalse(ex.getMessage().contains("MOCK-OTHER123"));
        assertFalse(ex.getMessage().contains("500"));
        verify(paymentRepository, never()).saveAndFlush(any(Payment.class));
        verify(paymentRepository, never()).findByOrderId(anyLong());
    }
}
