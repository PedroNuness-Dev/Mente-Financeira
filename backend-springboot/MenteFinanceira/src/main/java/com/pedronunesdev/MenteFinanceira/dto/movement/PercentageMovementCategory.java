package com.pedronunesdev.MenteFinanceira.dto.movement;

import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;

import java.math.BigDecimal;

public record PercentageMovementCategory(
        MovementCategoryResponse movementCategory,
        MovementType movementType,
        BigDecimal totalAmount,
        BigDecimal percentage
) {}