package com.pedronunesdev.MenteFinanceira.repositories.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.MovementCategory;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MovementCategoryRepository extends JpaRepository<MovementCategory, Long> {

    // MovementCategoryRepository
    @Query("""
    SELECT c FROM MovementCategory c
    WHERE c.movementType = :type OR c.movementType IS NULL
    ORDER BY c.name
""")
    List<MovementCategory> findAvailableFor(@Param("type") MovementType type);
}
