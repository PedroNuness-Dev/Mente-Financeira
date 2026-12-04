package com.pedronunesdev.MenteFinanceira.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserDeleteRequest(
        @NotBlank
        @Size(max = 72)
        String password
) {
}
