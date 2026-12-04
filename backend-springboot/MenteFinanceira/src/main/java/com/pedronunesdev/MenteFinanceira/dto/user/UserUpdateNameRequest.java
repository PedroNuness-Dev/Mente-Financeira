package com.pedronunesdev.MenteFinanceira.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserUpdateNameRequest(
        @NotBlank
        String name,
        @NotBlank
        @Size(max = 72)
        String password
) {
}
