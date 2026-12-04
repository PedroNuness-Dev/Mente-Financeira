package com.pedronunesdev.MenteFinanceira.dto.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserUpdateEmailRequest(
        @NotBlank
        @Email
        String email,
        @NotBlank
        @Size(max = 72)
        String password
) {
}
