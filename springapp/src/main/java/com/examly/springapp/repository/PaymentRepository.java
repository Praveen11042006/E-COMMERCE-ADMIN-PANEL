package com.examly.springapp.repository;

import com.examly.springapp.model.Payment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByOrderId(Long orderId);

    /** Batch lookup for a page of orders (avoids one query per order). */
    List<Payment> findByOrderIdIn(Collection<Long> orderIds);

    /** Idempotent retry lookup (Phase 23-D): unique when present. */
    Optional<Payment> findByIdempotencyKey(String idempotencyKey);

    /** Serializes refunds for one payment so two refunds cannot over-refund. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.id = :id")
    Optional<Payment> findByIdForUpdate(@Param("id") Long id);
}
