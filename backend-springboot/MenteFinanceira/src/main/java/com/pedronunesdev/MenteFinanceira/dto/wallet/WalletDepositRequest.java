package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record WalletDepositRequest(
        @NotNull
        @DecimalMin("0.01")
        BigDecimal depositAmount,
        @NotNull
        Long movementCategory,
        @NotBlank
        String description
) {
}