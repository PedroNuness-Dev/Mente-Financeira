package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public record WalletRegisterRequest(
        @NotNull
        @PositiveOrZero
        @Digits(integer = 17, fraction = 2)
        BigDecimal initialBalance,
        Long initialMovementCategoryId
) {
}