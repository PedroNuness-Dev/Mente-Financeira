package com.pedronunesdev.MenteFinanceira.dto.wallet;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Garante que os requests de carteira validam o novo contrato:
 * a categoria agora é o id (Long) de um registro do banco, não mais o nome de um enum.
 */
class WalletRequestValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private static <T> Set<String> invalidFields(T request) {
        return validator.validate(request).stream()
                .map(ConstraintViolation::getPropertyPath)
                .map(Object::toString)
                .collect(java.util.stream.Collectors.toSet());
    }

    @Nested
    @DisplayName("WalletDepositRequest")
    class Deposit {

        @Test
        @DisplayName("Request completo deve ser válido, inclusive com centavos")
        void validRequest() {
            assertThat(invalidFields(new WalletDepositRequest(new BigDecimal("0.01"), 1L, "Troco"))).isEmpty();
        }

        @Test
        @DisplayName("Sem categoria, deve acusar movementCategory")
        void categoryIsRequired() {
            assertThat(invalidFields(new WalletDepositRequest(BigDecimal.TEN, null, "Freela")))
                    .containsExactly("movementCategory");
        }

        @Test
        @DisplayName("Valor zero deve ser inválido")
        void zeroAmountIsInvalid() {
            assertThat(invalidFields(new WalletDepositRequest(BigDecimal.ZERO, 1L, "Freela")))
                    .containsExactly("depositAmount");
        }
    }

    @Nested
    @DisplayName("WalletWithdrawalRequest")
    class Withdrawal {

        @Test
        @DisplayName("Request completo deve ser válido, inclusive com centavos")
        void validRequest() {
            assertThat(invalidFields(new WalletWithdrawalRequest(new BigDecimal("0.50"), 2L, "Bala"))).isEmpty();
        }

        @Test
        @DisplayName("Sem categoria, deve acusar movementCategory")
        void categoryIsRequired() {
            assertThat(invalidFields(new WalletWithdrawalRequest(BigDecimal.TEN, null, "Feira")))
                    .containsExactly("movementCategory");
        }

        @Test
        @DisplayName("Valor zero deve ser inválido")
        void zeroAmountIsInvalid() {
            assertThat(invalidFields(new WalletWithdrawalRequest(BigDecimal.ZERO, 2L, "Feira")))
                    .containsExactly("withdrawalAmount");
        }
    }
}
