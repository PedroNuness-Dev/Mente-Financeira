package com.pedronunesdev.MenteFinanceira.dto.movement;

import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;

public record MovementCategoryResponse(
        Long movementCategoryId,
        String name,
        MovementType movementType
) {
}
