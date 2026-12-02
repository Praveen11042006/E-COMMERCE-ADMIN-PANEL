package com.examly.springapp.service;

import com.examly.springapp.model.Order;
import com.examly.springapp.exception.GlobalExceptionHandler.IdempotencyConflictException;
import com.examly.springapp.model.OrderItem;
import com.examly.springapp.model.Payment;
import com.examly.springapp.repository.OrderRepository;
import com.examly.springapp.repository.PaymentRepository;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Payments, invoices and refunds.
 *
 * <p>NO real financial credentials or external gateways are used: charges go
 * through a {@link PaymentProvider} bean, of which only
 * {@link MockPaymentProvider} ships today.
 *
 * <p>Status machine: {@code PENDING -> SUCCESS | FAILED}; an accepted payment can
 * then move {@code SUCCESS -> PARTIALLY_REFUNDED -> REFUNDED}.
 *
 * <p>Reliability properties (Phase 23-D):
 * <ul>
 *   <li>The order row is locked first, so competing charge attempts for one
 *       order serialise instead of both succeeding.</li>
 *   <li>An order can never receive a second successful payment.</li>
 *   <li>An optional idempotency key makes retries safe: replaying the same key
 *       for the same order returns the stored payment and creates nothing.</li>
 *   <li>Refunds are exact ({@link BigDecimal}, scale 2) and can never exceed
 *       the captured amount.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PaymentService {

    static final String STATUS_PENDING = "PENDING";
    static final String STATUS_SUCCESS = "SUCCESS";
    static final String STATUS_FAILED = "FAILED";
    static final String STATUS_REFUNDED = "REFUNDED";
    static final String STATUS_PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED";

    /** Upper bound for an idempotency key; matches the column width. */
    static final int MAX_IDEMPOTENCY_KEY_LENGTH = 128;

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final PaymentProvider paymentProvider;

    /** Charge without an idempotency key (unchanged public API). */
    public Payment pay(Long orderId, String method) {
        return pay(orderId, method, null);
    }

    /**
     * Charges an order, optionally idempotently.
     *
     * @param idempotencyKey optional client key; re-using it for the same order
     *                       returns the payment already stored
     */
    public Payment pay(Long orderId, String method, String idempotencyKey) {
        // The order row is the serialization point for competing payment attempts.
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ValidationException("Order not found"));

        String key = normalizeIdempotencyKey(idempotencyKey);
        if (key != null) {
            Optional<Payment> replay = paymentRepository.findByIdempotencyKey(key);
            if (replay.isPresent()) {
                Payment existing = replay.get();
                if (!orderId.equals(existing.getOrderId())) {
                    // Another order already claimed this key: answer 409 and
                    // never reveal that payment's id, amount, reference or
                    // invoice number.
                    throw new IdempotencyConflictException();
                }
                // Replay of an accepted request: no second charge, no new row.
                return existing;
            }
        }

        // D2: never pay a cancelled order.
        if (order.getStatus() != null && "CANCELLED".equalsIgnoreCase(order.getStatus().trim())) {
            throw new ValidationException("Cannot process payment for a cancelled order");
        }

        // D2: never create a second successful payment for the same order.
        boolean alreadyPaid = paymentRepository.findByOrderId(orderId).stream()
                .anyMatch(p -> STATUS_SUCCESS.equalsIgnoreCase(p.getStatus()));
        if (alreadyPaid) {
            throw new ValidationException("Payment already succeeded for this order");
        }

        Payment payment = Payment.builder()
                .orderId(orderId)
                .amount(order.getTotalAmount())
                .method(method == null || method.isBlank() ? "MOCK" : method)
                .status(STATUS_PENDING)
                .invoiceNumber(generateInvoiceNumber(orderId))
                .createdAt(LocalDateTime.now())
                .idempotencyKey(key)
                .refundedAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .build();

        PaymentProvider.ChargeResult result = paymentProvider.charge(order, payment.getMethod());
        if (result.success()) {
            payment.setStatus(STATUS_SUCCESS);
            payment.setTransactionRef(result.transactionRef());
        } else {
            // A decline is recorded, never thrown: the caller sees a FAILED payment.
            payment.setStatus(STATUS_FAILED);
            payment.setTransactionRef(null);
        }

        try {
            // Flush inside this boundary so a concurrent request with the same
            // idempotency key surfaces immediately as a unique-constraint
            // violation instead of failing later at commit time.
            return paymentRepository.saveAndFlush(payment);
        } catch (DataIntegrityViolationException ex) {
            // Another request claimed this idempotency key between our pre-check
            // and the insert. A failed flush leaves this transaction unusable
            // (Hibernate marks it rollback-only), so it must NOT be used for a
            // further read: returning a row read here would either fail at commit
            // or, worse, hand back a payment that may belong to a different order.
            //
            // Abort the transaction and answer 409. The client's retry lands on
            // the replay path above and receives its own original payment; if the
            // key belongs to another order the retry gets 409 again. No payment
            // data is ever returned from this branch.
            throw new IdempotencyConflictException();
        }
    }

    @Transactional(readOnly = true)
    public List<Payment> getPaymentsForOrder(Long orderId) {
        return paymentRepository.findByOrderId(orderId);
    }

    /**
     * Refunds all or part of an accepted payment (Phase 23-D).
     *
     * <p>The payment row is locked for the duration, refunded amounts are exact
     * decimals, and a refund can never exceed the amount still refundable.
     * Callers are expected to be ADMIN-only; that check lives at the controller.
     *
     * @param amount exact amount to refund (1..remaining, max 2 decimals)
     * @return the updated payment ({@code PARTIALLY_REFUNDED} or {@code REFUNDED})
     */
    public Payment refund(Long paymentId, BigDecimal amount) {
        if (paymentId == null) {
            throw new ValidationException("Payment id is required");
        }
        if (amount == null) {
            throw new ValidationException("Refund amount is required");
        }
        if (amount.signum() <= 0) {
            throw new ValidationException("Refund amount must be greater than zero");
        }
        if (amount.stripTrailingZeros().scale() > 2) {
            throw new ValidationException("Refund amount must have at most 2 decimal places");
        }

        Payment payment = paymentRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new ValidationException("Payment not found"));

        String status = payment.getStatus() == null ? "" : payment.getStatus().toUpperCase(Locale.ROOT);
        if (!STATUS_SUCCESS.equals(status) && !STATUS_PARTIALLY_REFUNDED.equals(status)) {
            throw new ValidationException("Only successful payments can be refunded");
        }

        BigDecimal captured = money(payment.getAmount());
        BigDecimal alreadyRefunded = payment.getRefundedAmount() == null
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : payment.getRefundedAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = captured.subtract(alreadyRefunded);
        BigDecimal requested = amount.setScale(2, RoundingMode.UNNECESSARY);

        if (requested.compareTo(remaining) > 0) {
            throw new ValidationException("Refund amount exceeds the refundable balance of "
                    + remaining.toPlainString());
        }

        BigDecimal refunded = alreadyRefunded.add(requested);
        payment.setRefundedAmount(refunded);
        payment.setStatus(refunded.compareTo(captured) == 0
                ? STATUS_REFUNDED
                : STATUS_PARTIALLY_REFUNDED);
        return paymentRepository.save(payment);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> buildInvoice(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ValidationException("Order not found"));

        List<Map<String, Object>> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (order.getOrderItems() != null) {
            for (OrderItem it : order.getOrderItems()) {
                BigDecimal unitPrice = money(it.getPriceAtPurchase());
                BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(it.getQuantity()));
                subtotal = subtotal.add(lineTotal);

                Map<String, Object> m = new LinkedHashMap<>();
                m.put("product", it.getProduct() != null ? it.getProduct().getName() : "Product");
                m.put("quantity", it.getQuantity());
                m.put("unitPrice", toDouble(unitPrice));
                m.put("lineTotal", toDouble(lineTotal));
                items.add(m);
            }
        }

        String invoiceNumber = paymentRepository.findByOrderId(orderId).stream()
                .map(Payment::getInvoiceNumber)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(generateInvoiceNumber(orderId));

        Map<String, Object> invoice = new LinkedHashMap<>();
        invoice.put("invoiceNumber", invoiceNumber);
        invoice.put("orderId", order.getId());
        invoice.put("customer", order.getCustomerName());
        invoice.put("customerEmail", order.getCustomerEmail());
        invoice.put("shippingAddress", order.getShippingAddress());
        invoice.put("orderDate", order.getOrderDate() != null ? order.getOrderDate().toString() : "");
        invoice.put("status", order.getStatus());
        invoice.put("currency", "INR");
        invoice.put("items", items);
        invoice.put("subtotal", toDouble(subtotal));
        invoice.put("discount", toDouble(money(order.getDiscountAmount())));
        invoice.put("couponCode", order.getCouponCode());
        invoice.put("total", toDouble(money(order.getTotalAmount())));
        return invoice;
    }

    /** Normalises an optional key: blank -> null, too long -> rejected. */
    private String normalizeIdempotencyKey(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String key = raw.trim();
        if (key.length() > MAX_IDEMPOTENCY_KEY_LENGTH) {
            throw new ValidationException("Idempotency-Key must be at most "
                    + MAX_IDEMPOTENCY_KEY_LENGTH + " characters");
        }
        return key;
    }

    private String generateInvoiceNumber(Long orderId) {
        return "INV-" + LocalDateTime.now().getYear() + "-" + String.format("%05d", orderId);
    }

    /** Converts a legacy double to an exact 2-decimal amount. */
    private static BigDecimal money(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }

    private static double toDouble(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
}
