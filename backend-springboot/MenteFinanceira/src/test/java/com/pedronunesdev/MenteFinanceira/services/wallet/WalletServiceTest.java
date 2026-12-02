package com.pedronunesdev.MenteFinanceira.services.wallet;

import com.pedronunesdev.MenteFinanceira.domain.user.User;
import com.pedronunesdev.MenteFinanceira.domain.wallet.Wallet;
import com.pedronunesdev.MenteFinanceira.dto.movement.MovementCategoryResponse;
import com.pedronunesdev.MenteFinanceira.dto.movement.MovementResponse;
import com.pedronunesdev.MenteFinanceira.dto.wallet.WalletDepositRequest;
import com.pedronunesdev.MenteFinanceira.dto.wallet.WalletRegisterRequest;
import com.pedronunesdev.MenteFinanceira.dto.wallet.WalletResponse;
import com.pedronunesdev.MenteFinanceira.dto.wallet.WalletWithdrawalRequest;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import com.pedronunesdev.MenteFinanceira.exception.BusinessRuleException;
import com.pedronunesdev.MenteFinanceira.exception.ResourceNotFoundException;
import com.pedronunesdev.MenteFinanceira.exception.WalletAlreadyExistsException;
import com.pedronunesdev.MenteFinanceira.repositories.wallet.WalletRepository;
import com.pedronunesdev.MenteFinanceira.services.auth.AuthenticationService;
import com.pedronunesdev.MenteFinanceira.services.movement.MovementService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WalletServiceTest {

    private static final Long USER_ID = 1L;
    private static final Long DEPOSITO_ID = 18L;
    private static final Long MERCADO_ID = 2L;

    @Mock
    private WalletRepository walletRepository;
    @Mock
    private MovementService movementService;
    @Mock
    private AuthenticationService authenticationService;
    @InjectMocks
    private WalletService walletService;

    private static MovementResponse movementResponse(MovementType type, Long categoryId, String categoryName) {
        return new MovementResponse(
                50L, BigDecimal.TEN, null, type, new MovementCategoryResponse(categoryId, categoryName, type), "qualquer");
    }

    private static Wallet walletWithBalance(String balance) {
        return Wallet.builder().walletId(10L).balance(new BigDecimal(balance)).build();
    }

    @Nested
    @DisplayName("Abertura de carteira")
    class RegisterWallet {

        @Test
        @DisplayName("Deve salvar a carteira com o saldo inicial e registrar o depósito inicial na categoria informada")
        void shouldSaveWalletAndRegisterInitialDepositWithGivenCategory() {
            User user = User.builder().id(USER_ID).name("Pedro").build();
            WalletRegisterRequest request = new WalletRegisterRequest(new BigDecimal("500.00"), DEPOSITO_ID);
            MovementResponse movement = movementResponse(MovementType.ENTRADA, DEPOSITO_ID, "Depósito");

            when(authenticationService.getAuthenticatedUser()).thenReturn(user);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.empty());
            when(walletRepository.save(any(Wallet.class))).thenAnswer(invocation -> {
                Wallet toSave = invocation.getArgument(0);
                toSave.setWalletId(10L);
                return toSave;
            });
            when(movementService.registerMovement(any(), any(), any(), any(), any())).thenReturn(movement);

            WalletResponse response = walletService.registerWalletForUser(request);

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            Wallet saved = walletCaptor.getValue();

            assertThat(saved.getBalance()).isEqualByComparingTo("500.00");
            assertThat(saved.getUser()).isSameAs(user);

            verify(movementService).registerMovement(
                    request.initialBalance(), "Depósito inicial", MovementType.ENTRADA, DEPOSITO_ID, saved);

            assertThat(response.id()).isEqualTo(10L);
            assertThat(response.balance()).isEqualByComparingTo("500.00");
            assertThat(response.creationDate()).isEqualTo(saved.getCreationDate());
            assertThat(response.updateDate()).isEqualTo(saved.getUpdateDate());
        }

        @Test
        @DisplayName("Com saldo inicial zero escrito como 0.00, deve salvar a carteira sem registrar movimentação")
        void shouldNotRegisterMovementWhenInitialBalanceIsZeroWithScale() {
            User user = User.builder().id(USER_ID).name("Pedro").build();
            // 0.00 tem escala 2: um equals(BigDecimal.ZERO) daria false aqui
            WalletRegisterRequest request = new WalletRegisterRequest(new BigDecimal("0.00"), DEPOSITO_ID);

            when(authenticationService.getAuthenticatedUser()).thenReturn(user);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.empty());

            WalletResponse response = walletService.registerWalletForUser(request);

            verify(walletRepository).save(any(Wallet.class));
            verifyNoInteractions(movementService);
            assertThat(response.balance()).isEqualByComparingTo("0");
        }

        @Test
        @DisplayName("Com saldo inicial zero, a categoria é opcional")
        void shouldAcceptZeroInitialBalanceWithoutCategory() {
            User user = User.builder().id(USER_ID).name("Pedro").build();

            when(authenticationService.getAuthenticatedUser()).thenReturn(user);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.empty());

            WalletResponse response = walletService.registerWalletForUser(
                    new WalletRegisterRequest(BigDecimal.ZERO, null));

            verify(walletRepository).save(any(Wallet.class));
            verifyNoInteractions(movementService);
            assertThat(response.balance()).isEqualByComparingTo("0");
        }

        @Test
        @DisplayName("Com saldo inicial positivo e sem categoria, deve lançar BusinessRuleException antes de consultar ou salvar")
        void shouldRequireCategoryWhenInitialBalanceIsPositive() {
            assertThatThrownBy(() -> walletService.registerWalletForUser(
                    new WalletRegisterRequest(new BigDecimal("500.00"), null)))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(authenticationService, walletRepository, movementService);
        }

        @Test
        @DisplayName("Se o usuário já tem carteira, deve lançar erro sem salvar nem registrar movimentação")
        void shouldRejectSecondWallet() {
            User user = User.builder().id(USER_ID).name("Pedro").build();

            when(authenticationService.getAuthenticatedUser()).thenReturn(user);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.of(walletWithBalance("100.00")));

            assertThatThrownBy(() -> walletService.registerWalletForUser(
                    new WalletRegisterRequest(new BigDecimal("500.00"), DEPOSITO_ID)))
                    .isInstanceOf(WalletAlreadyExistsException.class);

            verify(walletRepository, never()).save(any());
            verifyNoInteractions(movementService);
        }
    }

    @Nested
    @DisplayName("Depósito")
    class Deposit {

        @Test
        @DisplayName("Deve somar o valor ao saldo e registrar uma ENTRADA com a categoria do request")
        void shouldAddToBalanceAndRegisterIncome() {
            Wallet wallet = walletWithBalance("100.00");
            WalletDepositRequest request = new WalletDepositRequest(new BigDecimal("50.00"), DEPOSITO_ID, "Freela");
            MovementResponse movement = movementResponse(MovementType.ENTRADA, DEPOSITO_ID, "Depósito");

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.of(wallet));
            when(movementService.registerMovement(any(), any(), any(), any(), any())).thenReturn(movement);

            WalletResponse response = walletService.depositToWallet(request);

            assertThat(wallet.getBalance()).isEqualByComparingTo("150.00");
            verify(walletRepository).save(wallet);
            verify(movementService).registerMovement(
                    request.depositAmount(), "Freela", MovementType.ENTRADA, DEPOSITO_ID, wallet);

            assertThat(response.id()).isEqualTo(10L);
            assertThat(response.balance()).isEqualByComparingTo("150.00");
        }

        @Test
        @DisplayName("Sem carteira, deve lançar ResourceNotFoundException sem registrar movimentação")
        void shouldRejectWhenUserHasNoWallet() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> walletService.depositToWallet(
                    new WalletDepositRequest(new BigDecimal("50.00"), DEPOSITO_ID, "Freela")))
                    .isInstanceOf(ResourceNotFoundException.class);

            verify(walletRepository, never()).save(any());
            verifyNoInteractions(movementService);
        }
    }

    @Nested
    @DisplayName("Retirada")
    class Withdraw {

        @Test
        @DisplayName("Deve subtrair o valor do saldo e registrar uma RETIRADA com a categoria do request")
        void shouldSubtractFromBalanceAndRegisterWithdrawal() {
            Wallet wallet = walletWithBalance("100.00");
            WalletWithdrawalRequest request = new WalletWithdrawalRequest(new BigDecimal("30.00"), MERCADO_ID, "Feira");
            MovementResponse movement = movementResponse(MovementType.RETIRADA, MERCADO_ID, "Mercado");

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.of(wallet));
            when(movementService.registerMovement(any(), any(), any(), any(), any())).thenReturn(movement);

            WalletResponse response = walletService.withdrawFromWallet(request);

            assertThat(wallet.getBalance()).isEqualByComparingTo("70.00");
            verify(walletRepository).save(wallet);
            verify(movementService).registerMovement(
                    request.withdrawalAmount(), "Feira", MovementType.RETIRADA, MERCADO_ID, wallet);

            assertThat(response.id()).isEqualTo(10L);
            assertThat(response.balance()).isEqualByComparingTo("70.00");
        }

        @Test
        @DisplayName("Deve permitir retirada maior que o saldo, deixando a carteira negativa (decisão de produto)")
        void shouldAllowNegativeBalance() {
            Wallet wallet = walletWithBalance("100.00");

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.of(wallet));
            when(movementService.registerMovement(any(), any(), any(), any(), any()))
                    .thenReturn(movementResponse(MovementType.RETIRADA, MERCADO_ID, "Mercado"));

            WalletResponse response = walletService.withdrawFromWallet(
                    new WalletWithdrawalRequest(new BigDecimal("150.00"), MERCADO_ID, "Compra do mês"));

            assertThat(response.balance()).isEqualByComparingTo("-50.00");
        }

        @Test
        @DisplayName("Sem carteira, deve lançar ResourceNotFoundException sem registrar movimentação")
        void shouldRejectWhenUserHasNoWallet() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(walletRepository.findWalletByUserId(USER_ID)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> walletService.withdrawFromWallet(
                    new WalletWithdrawalRequest(new BigDecimal("30.00"), MERCADO_ID, "Feira")))
                    .isInstanceOf(ResourceNotFoundException.class);

            verify(walletRepository, never()).save(any());
            verifyNoInteractions(movementService);
        }
    }
}
