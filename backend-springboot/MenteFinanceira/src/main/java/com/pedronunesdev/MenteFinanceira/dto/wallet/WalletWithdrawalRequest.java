package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record WalletWithdrawalRequest(
        @NotNull
        @DecimalMin("0.01")
        BigDecimal withdrawalAmount,
        @NotNull
        Long movementCategory,
        @NotBlank
        String description
) {
}