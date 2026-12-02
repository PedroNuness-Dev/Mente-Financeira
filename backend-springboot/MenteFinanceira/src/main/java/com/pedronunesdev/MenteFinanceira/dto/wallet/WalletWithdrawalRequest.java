package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record WalletWithdrawalRequest(
        @NotNull
        @DecimalMin("0.01")
        @Digits(integer = 17, fraction = 2)
        BigDecimal withdrawalAmount,
        @NotNull
        Long movementCategory,
        @NotBlank
        @Size(max = 255)
        String description
) {
}