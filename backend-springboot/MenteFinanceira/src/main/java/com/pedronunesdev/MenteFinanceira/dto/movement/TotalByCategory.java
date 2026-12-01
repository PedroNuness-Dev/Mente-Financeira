package com.pedronunesdev.MenteFinanceira.dto.movement;

import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;

import java.math.BigDecimal;

public record TotalByCategory(
        MovementCategoryResponse movementCategory,
        MovementType movementType,
        BigDecimal totalAmount
) {
    public TotalByCategory(Long categoryId, String categoryName, MovementType categoryType,
                           MovementType movementType, BigDecimal totalAmount) {
        this(new MovementCategoryResponse(categoryId, categoryName, categoryType), movementType, totalAmount);
    }
}