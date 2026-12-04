package com.pedronunesdev.MenteFinanceira.repositories.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.Movement;
import com.pedronunesdev.MenteFinanceira.domain.wallet.Wallet;
import com.pedronunesdev.MenteFinanceira.dto.movement.SummaryMovements;
import com.pedronunesdev.MenteFinanceira.dto.movement.TotalByCategory;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MovementRepository extends JpaRepository<Movement,Long> {

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
    AND m.executionDate >= :start
    AND m.executionDate < :end
""")
    Page<Movement> findMovementsByDate(
            @Param("id") Long userId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            Pageable pageable);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
    AND m.executionDate >= :start
    AND m.executionDate < :end
    AND m.movementType = :movementType
""")
    Page<Movement> findMovementsByDateAndMovementType(
            @Param("id") Long userId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            @Param("movementType") MovementType movementType,
            Pageable pageable);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
    AND m.executionDate >= :start
    AND m.executionDate < :end
    AND m.movementCategory.movementCategoryId = :movementCategoryId
""")
    Page<Movement> findMovementsByDateAndMovementCategoryId(
            @Param("id") Long userId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            @Param("movementCategoryId") Long movementCategoryId,
            Pageable pageable);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
""")
    Page<Movement> findAllMovementsByUser(
            @Param("id") Long userId,
            Pageable pageable);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
    AND m.movementType = :movementType
""")
    Page<Movement> findAllMovementsByUserAndMovementType(
            @Param("id") Long userId,
            @Param("movementType") MovementType movementType,
            Pageable pageable);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet.user.id = :id
    AND m.movementCategory.movementCategoryId = :movementCategoryId
""")
    Page<Movement> findAllMovementsByUserAndMovementCategoryId(
            @Param("id") Long userId,
            @Param("movementCategoryId") Long movementCategoryId,
            Pageable pageable);

    @Query("""
    SELECT new com.pedronunesdev.MenteFinanceira.dto.movement.TotalByCategory(
        c.movementCategoryId, c.name, c.movementType, m.movementType, SUM(m.movedAmount))
    FROM Movement m
    JOIN m.movementCategory c
    WHERE m.wallet.user.id = :id
    AND m.executionDate >= :firstDay
    AND m.executionDate < :lastDay
    GROUP BY c.movementCategoryId, c.name, c.movementType, m.movementType
    ORDER BY SUM(m.movedAmount) DESC
""")
    List<TotalByCategory> totalByCategory(@Param("id") Long userId, @Param("firstDay") LocalDateTime firstDay, @Param("lastDay") LocalDateTime lastDay);

    @Query("""
    SELECT m FROM Movement m
    WHERE m.wallet = :wallet
    AND m.movementId = :movementId
""")
    Optional<Movement> findMovementByMovementIdAndWallet(@Param("movementId") Long movementId, @Param("wallet") Wallet wallet);

    @Query("""
    SELECT new com.pedronunesdev.MenteFinanceira.dto.movement.SummaryMovements(
        SUM(CASE WHEN m.movementType = :income THEN m.movedAmount ELSE NULL END),
        SUM(CASE WHEN m.movementType = :withdrawal THEN m.movedAmount ELSE NULL END),
        COUNT(m),
        COUNT(CASE WHEN m.movementType = :withdrawal THEN 1 ELSE NULL END),
        COUNT(CASE WHEN m.movementType = :income THEN 1 ELSE NULL END),
        COUNT(DISTINCT YEAR(m.executionDate) * 100 + MONTH(m.executionDate)))
    FROM Movement m
    WHERE m.wallet.user.id = :userId
""")
    SummaryMovements summarize(@Param("userId") Long userId,
                               @Param("income") MovementType income,
                               @Param("withdrawal") MovementType withdrawal);
}