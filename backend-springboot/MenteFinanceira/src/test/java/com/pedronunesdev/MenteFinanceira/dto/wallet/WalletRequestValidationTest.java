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

        @Test
        @DisplayName("Valor com mais de 2 casas decimais deve ser inválido")
        void moreThanTwoDecimalPlacesIsInvalid() {
            assertThat(invalidFields(new WalletDepositRequest(new BigDecimal("10.999"), 1L, "Freela")))
                    .containsExactly("depositAmount");
        }

        @Test
        @DisplayName("Descrição com mais de 255 caracteres deve ser inválida")
        void descriptionLongerThan255IsInvalid() {
            assertThat(invalidFields(new WalletDepositRequest(BigDecimal.TEN, 1L, "a".repeat(256))))
                    .containsExactly("description");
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

        @Test
        @DisplayName("Valor maior que NUMERIC(19,2) deve ser inválido")
        void amountWithMoreThan17IntegerDigitsIsInvalid() {
            assertThat(invalidFields(new WalletWithdrawalRequest(new BigDecimal("1" + "0".repeat(17)), 2L, "Feira")))
                    .containsExactly("withdrawalAmount");
        }

        @Test
        @DisplayName("Descrição com mais de 255 caracteres deve ser inválida")
        void descriptionLongerThan255IsInvalid() {
            assertThat(invalidFields(new WalletWithdrawalRequest(BigDecimal.TEN, 2L, "a".repeat(256))))
                    .containsExactly("description");
        }
    }

    @Nested
    @DisplayName("WalletRegisterRequest")
    class Register {

        @Test
        @DisplayName("Saldo inicial zero deve ser válido, mesmo sem categoria")
        void zeroInitialBalanceWithoutCategoryIsValid() {
            assertThat(invalidFields(new WalletRegisterRequest(new BigDecimal("0.00"), null))).isEmpty();
        }

        @Test
        @DisplayName("Saldo inicial positivo com categoria deve ser válido")
        void positiveInitialBalanceIsValid() {
            assertThat(invalidFields(new WalletRegisterRequest(new BigDecimal("1500.50"), 18L))).isEmpty();
        }

        @Test
        @DisplayName("Saldo inicial negativo deve ser inválido")
        void negativeInitialBalanceIsInvalid() {
            assertThat(invalidFields(new WalletRegisterRequest(new BigDecimal("-0.01"), 18L)))
                    .containsExactly("initialBalance");
        }

        @Test
        @DisplayName("Sem saldo inicial deve ser inválido")
        void nullInitialBalanceIsInvalid() {
            assertThat(invalidFields(new WalletRegisterRequest(null, 18L)))
                    .containsExactly("initialBalance");
        }

        @Test
        @DisplayName("Saldo inicial com mais de 2 casas decimais deve ser inválido")
        void moreThanTwoDecimalPlacesIsInvalid() {
            assertThat(invalidFields(new WalletRegisterRequest(new BigDecimal("10.999"), 18L)))
                    .containsExactly("initialBalance");
        }
    }
}
