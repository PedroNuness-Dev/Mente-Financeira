package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record WalletRegisterRequest(
        @NotNull
        BigDecimal initialBalance,
        @NotNull
        Long initialMovementCategoryId
) {
}