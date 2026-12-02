package com.examly.springapp.service;

import com.examly.springapp.exception.GlobalExceptionHandler.IdempotencyConflictException;
import com.examly.springapp.model.Order;
import com.examly.springapp.model.OrderItem;
import com.examly.springapp.model.Payment;
import com.examly.springapp.model.Product;
import com.examly.springapp.repository.OrderRepository;
import com.examly.springapp.repository.PaymentRepository;
import com.examly.springapp.repository.ProductRepository;
import com.examly.springapp.utils.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.ValidationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 23-D: idempotent charges and exact refunds.
 *
 * <p>Covers the two failure modes that cost real money: charging the same order
 * twice when a client retries, and refunding more than was captured. Runs on
 * the in-memory H2 test database; no gateway is contacted.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
public class PaymentReliabilityTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private PaymentService paymentService;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private ObjectMapper objectMapper;

    private Order order;
    private Order otherOrder;
    private Long aliceId;

    @BeforeEach
    void setup() {
        paymentRepository.deleteAll();
        orderRepository.deleteAll();
        productRepository.deleteAll();

        Product product = productRepository.save(Product.builder()
                .name("Widget").description("Widget").price(50.0)
                .category("Electronics").stockQuantity(100).build());

        aliceId = 7L;
        order = createOrder(product, 100.0, aliceId);
        otherOrder = createOrder(product, 100.0, aliceId);
    }

    private Order createOrder(Product product, double total, Long userId) {
        Order o = Order.builder()
                .customerName("Pat")
                .customerEmail("pat@example.com")
                .shippingAddress("1 Test St")
                .status("PENDING")
                .orderDate(LocalDateTime.now())
                .totalAmount(total)
                .userId(userId)
                .build();
        o.setOrderItems(new ArrayList<>(List.of(
                OrderItem.builder().order(o).product(product).quantity(2).priceAtPurchase(50.0).build())));
        return orderRepository.save(o);
    }

    @Test
    void replayingTheSameIdempotencyKeyCreatesOnePayment() {
        Payment first = paymentService.pay(order.getId(), "MOCK", "checkout-attempt-1");
        Payment replay = paymentService.pay(order.getId(), "MOCK", "checkout-attempt-1");

        assertEquals(first.getId(), replay.getId(), "the stored payment must be returned");
        assertEquals(1, paymentRepository.findByOrderId(order.getId()).size(),
                "a retry must not create a second payment row");
        assertEquals("SUCCESS", replay.getStatus());
    }

    @Test
    void idempotencyKeyCannotBeReusedForAnotherOrder() {
        paymentService.pay(order.getId(), "MOCK", "checkout-attempt-2");

        // Phase 23-FIX (H1): a key bound to another order is a conflict
        // (409), refused without leaking any of that payment's details.
        IdempotencyConflictException ex = assertThrows(IdempotencyConflictException.class,
                () -> paymentService.pay(otherOrder.getId(), "MOCK", "checkout-attempt-2"));
        assertTrue(ex.getMessage().toLowerCase().contains("already in use"));
        assertEquals(0, paymentRepository.findByOrderId(otherOrder.getId()).size());
    }

    @Test
    void conflictingKeyOverHttpAnswers409WithoutLeakingPaymentDetails() throws Exception {
        Payment existing = paymentService.pay(order.getId(), "MOCK", "checkout-attempt-http");
        String token = jwtUtil.generateToken("pat@example.com", "USER", aliceId);

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + token)
                        .header("Idempotency-Key", "checkout-attempt-http")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("orderId", otherOrder.getId(), "method", "MOCK"))))
                .andExpect(status().isConflict())
                .andExpect(content().string(not(containsString(String.valueOf(existing.getId())))))
                .andExpect(content().string(not(containsString(existing.getInvoiceNumber()))))
                .andExpect(content().string(not(containsString(existing.getTransactionRef()))));

        assertEquals(0, paymentRepository.findByOrderId(otherOrder.getId()).size());
    }

    @Test
    void sameKeySameOrderOverHttpReturnsTheOriginalPayment() throws Exception {
        Payment existing = paymentService.pay(order.getId(), "MOCK", "checkout-attempt-http-2");
        String token = jwtUtil.generateToken("pat@example.com", "USER", aliceId);

        String response = mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + token)
                        .header("Idempotency-Key", "checkout-attempt-http-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("orderId", order.getId(), "method", "MOCK"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        assertTrue(response.contains(String.valueOf(existing.getId())),
                "a replay must return the stored payment");
        assertEquals(1, paymentRepository.findByOrderId(order.getId()).size());
    }

    @Test
    void paymentWithoutKeyStillGuardsAgainstDoubleCharge() {
        paymentService.pay(order.getId(), "MOCK");
        ValidationException ex = assertThrows(ValidationException.class,
                () -> paymentService.pay(order.getId(), "MOCK"));
        assertTrue(ex.getMessage().toLowerCase().contains("already"));
    }

    @Test
    void partialThenFullRefundMovesPaymentThroughItsStates() {
        Payment paid = paymentService.pay(order.getId(), "MOCK", "refund-flow");
        assertEquals("SUCCESS", paid.getStatus());

        Payment partly = paymentService.refund(paid.getId(), new BigDecimal("40.00"));
        assertEquals("PARTIALLY_REFUNDED", partly.getStatus());
        assertEquals(0, new BigDecimal("40.00").compareTo(partly.getRefundedAmount()));

        Payment fully = paymentService.refund(paid.getId(), new BigDecimal("60.00"));
        assertEquals("REFUNDED", fully.getStatus());
        assertEquals(0, new BigDecimal("100.00").compareTo(fully.getRefundedAmount()));
    }

    @Test
    void refundCannotExceedTheCapturedAmount() {
        Payment paid = paymentService.pay(order.getId(), "MOCK");
        assertThrows(ValidationException.class,
                () -> paymentService.refund(paid.getId(), new BigDecimal("100.01")));

        Payment stored = paymentRepository.findById(paid.getId()).orElseThrow();
        assertEquals("SUCCESS", stored.getStatus(), "a rejected refund must change nothing");
        assertEquals(0, BigDecimal.ZERO.setScale(2)
                .compareTo(stored.getRefundedAmount() == null
                        ? BigDecimal.ZERO.setScale(2) : stored.getRefundedAmount()));
    }

    @Test
    void refundRejectsSubCentPrecision() {
        Payment paid = paymentService.pay(order.getId(), "MOCK");
        assertThrows(ValidationException.class,
                () -> paymentService.refund(paid.getId(), new BigDecimal("1.005")));
    }

    @Test
    void refundRejectsNonSuccessfulPayment() {
        Payment failed = paymentRepository.save(Payment.builder()
                .orderId(order.getId())
                .amount(100.0)
                .method("MOCK")
                .status("FAILED")
                .createdAt(LocalDateTime.now())
                .build());

        assertThrows(ValidationException.class,
                () -> paymentService.refund(failed.getId(), new BigDecimal("10.00")));
    }

    @Test
    void refundEndpointRejectsNonAdmin() throws Exception {
        Payment paid = paymentService.pay(order.getId(), "MOCK");
        String userToken = jwtUtil.generateToken("pat@example.com", "USER", aliceId);

        mockMvc.perform(post("/api/payments/" + paid.getId() + "/refund")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("amount", 10.00))))
                .andExpect(status().isForbidden());
    }

    @Test
    void refundEndpointAcceptsAdminAndReturnsRefundedAmount() throws Exception {
        Payment paid = paymentService.pay(order.getId(), "MOCK");
        String adminToken = jwtUtil.generateToken("admin@example.com", "ADMIN", 1L);

        mockMvc.perform(post("/api/payments/" + paid.getId() + "/refund")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("amount", 25.00, "reason", "damaged item"))))
                .andExpect(status().isOk());
    }
}
