package com.pedronunesdev.MenteFinanceira.dto.wallet;

import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;

import java.math.BigDecimal;

public record RollBackBalance(
        MovementType movementType,
        BigDecimal transectionAmount
) {
}
