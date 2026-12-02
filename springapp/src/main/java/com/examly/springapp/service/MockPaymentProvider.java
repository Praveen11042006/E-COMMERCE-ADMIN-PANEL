package com.examly.springapp.service;

import com.examly.springapp.model.Order;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Development provider that reproduces the behaviour the application always
 * had: every charge succeeds deterministically, with a generated reference and
 * no external call.
 *
 * <p>It is selected unless {@code payment.provider} is set to something else,
 * so existing deployments keep working unchanged. It is NOT a payment gateway:
 * no money moves and no card data is handled.
 */
@Component
@ConditionalOnProperty(name = "payment.provider", havingValue = "mock", matchIfMissing = true)
public class MockPaymentProvider implements PaymentProvider {

    @Override
    public String name() {
        return "MOCK";
    }

    @Override
    public ChargeResult charge(Order order, String method) {
        // Mock gateway: deterministic success (no external calls).
        return ChargeResult.success("MOCK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
    }
}
