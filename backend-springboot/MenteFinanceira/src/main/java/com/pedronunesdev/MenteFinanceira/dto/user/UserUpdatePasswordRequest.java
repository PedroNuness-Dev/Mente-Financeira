package com.pedronunesdev.MenteFinanceira.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserUpdatePasswordRequest(
        @NotBlank
        @Size(max = 72)
        String currentPassword,
        @NotBlank
        @Size(max = 72)
        String newPassword
) {
}
