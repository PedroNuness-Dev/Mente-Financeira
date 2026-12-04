package com.pedronunesdev.MenteFinanceira.dto.movement;

import java.math.BigDecimal;

public record SummaryMovements(
        BigDecimal totalIncome,
        BigDecimal totalWithdrawal,
        Long movementCountTotal,
        Long movementCountWithdrawal,
        Long movementCountDeposit,
        Long activeMonths
) {

    public SummaryMovements {
        totalIncome = totalIncome == null ? BigDecimal.ZERO : totalIncome;
        totalWithdrawal = totalWithdrawal == null ? BigDecimal.ZERO : totalWithdrawal;
    }
}
