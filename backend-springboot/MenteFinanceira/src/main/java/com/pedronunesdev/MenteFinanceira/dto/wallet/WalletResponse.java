package com.pedronunesdev.MenteFinanceira.dto.wallet;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record WalletResponse(
        Long id,
        BigDecimal balance,
        LocalDateTime creationDate,
        LocalDateTime updateDate
) {
}