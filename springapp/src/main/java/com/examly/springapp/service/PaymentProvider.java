package com.examly.springapp.service;

import com.examly.springapp.model.Order;

/**
 * Provider-independent payment charge abstraction (Phase 23-D).
 *
 * <p>The application currently ships only {@link MockPaymentProvider}: no real
 * gateway credential exists in this project, so no card data is collected and
 * no external HTTP call is ever made. A real provider integration is added by
 * implementing this interface and exposing it as the single
 * {@code PaymentProvider} bean; no calling code has to change.
 *
 * <p>Implementations MUST NOT throw for a declined charge: a decline is a
 * normal {@link ChargeResult} with {@code success = false}. Throwing is
 * reserved for infrastructure failures.
 */
public interface PaymentProvider {

    /** Stable provider identifier stored for diagnostics (e.g. {@code MOCK}). */
    String name();

    /**
     * Attempts to charge the full amount of {@code order}.
     *
     * <p>The amount is always derived server-side from the persisted order; a
     * caller can never supply a price.
     */
    ChargeResult charge(Order order, String method);

    /**
     * Outcome of a charge attempt.
     *
     * @param success         {@code true} when the charge was accepted
     * @param transactionRef  provider reference, or {@code null} on failure
     * @param failureReason   short non-sensitive reason, or {@code null} on success
     */
    record ChargeResult(boolean success, String transactionRef, String failureReason) {

        public static ChargeResult success(String transactionRef) {
            return new ChargeResult(true, transactionRef, null);
        }

        public static ChargeResult failure(String failureReason) {
            return new ChargeResult(false, null, failureReason);
        }
    }
}
