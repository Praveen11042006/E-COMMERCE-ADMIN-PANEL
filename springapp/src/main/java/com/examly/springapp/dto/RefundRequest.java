package com.examly.springapp.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;

/** Request body for an admin refund (Phase 23-D). */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RefundRequest {

    /** Exact amount to refund; never derived from a client-supplied price. */
    @NotNull(message = "amount is required")
    @DecimalMin(value = "0.01", message = "amount must be at least 0.01")
    @Digits(integer = 10, fraction = 2, message = "amount must have at most 2 decimal places")
    private BigDecimal amount;

    /** Optional short reason, stored in the audit log. */
    private String reason;
}
