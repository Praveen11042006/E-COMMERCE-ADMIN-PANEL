package com.examly.springapp.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentRequest {

    @NotNull(message = "orderId is required")
    private Long orderId;

    /** MOCK by default — no real gateway is used. */
    private String method;

    /**
     * Optional idempotency key (Phase 23-D). Retrying the same key for the
     * same order returns the payment already recorded instead of charging
     * again. The {@code Idempotency-Key} header is used when this is blank.
     */
    private String idempotencyKey;
}
