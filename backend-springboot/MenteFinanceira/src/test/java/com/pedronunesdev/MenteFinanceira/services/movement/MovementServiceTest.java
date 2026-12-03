package com.pedronunesdev.MenteFinanceira.services.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.Movement;
import com.pedronunesdev.MenteFinanceira.domain.movement.MovementCategory;
import com.pedronunesdev.MenteFinanceira.domain.wallet.Wallet;
import com.pedronunesdev.MenteFinanceira.dto.movement.*;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import com.pedronunesdev.MenteFinanceira.exception.BusinessRuleException;
import com.pedronunesdev.MenteFinanceira.exception.ResourceNotFoundException;
import com.pedronunesdev.MenteFinanceira.mappers.movement.MovementMapper;
import com.pedronunesdev.MenteFinanceira.repositories.movement.MovementRepository;
import com.pedronunesdev.MenteFinanceira.services.auth.AuthenticationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class   MovementServiceTest {

    private static final Long USER_ID = 1L;
    private static final Pageable PAGEABLE = PageRequest.of(0, 20);

    // Categorias agora são registros do banco: nos testes, só instâncias com id e nome
    private static final MovementCategory SALARIO = category(1L, "Salário", MovementType.ENTRADA);
    private static final MovementCategory RENDIMENTOS = category(2L, "Rendimentos", MovementType.ENTRADA);
    private static final MovementCategory MERCADO = category(3L, "Mercado", MovementType.RETIRADA);
    private static final MovementCategory LAZER = category(4L, "Lazer", MovementType.RETIRADA);
    // Sem tipo: vale tanto para entrada quanto para retirada
    private static final MovementCategory INVESTIMENTOS = category(5L, "Investimentos", null);

    @Mock
    private MovementRepository movementRepository;
    @Mock
    private AuthenticationService authenticationService;
    @Mock
    private MovementMapper movementMapper;
    @Mock
    private MovementCategoryService movementCategoryService;
    @InjectMocks
    private MovementService movementService;

    private static MovementCategory category(Long id, String name, MovementType type) {
        return MovementCategory.builder().movementCategoryId(id).name(name).movementType(type).build();
    }

    private static MovementCategoryResponse responseOf(MovementCategory category) {
        return new MovementCategoryResponse(
                category.getMovementCategoryId(), category.getName(), category.getMovementType());
    }

    @Nested
    @DisplayName("Registro de movimentação")
    class RegisterMovement {

        @Test
        @DisplayName("Deve buscar a categoria pelo id, montar a movimentação, salvar e devolver os dados salvos")
        void shouldBuildSaveAndReturnMovement() {
            Wallet wallet = Wallet.builder().walletId(10L).balance(new BigDecimal("500.00")).build();
            LocalDateTime executionDate = LocalDateTime.of(2026, 11, 17, 14, 30);

            when(movementCategoryService.getById(MERCADO.getMovementCategoryId())).thenReturn(MERCADO);
            when(movementRepository.save(any(Movement.class))).thenAnswer(invocation -> {
                Movement toSave = invocation.getArgument(0);
                toSave.setMovementId(99L);
                toSave.setExecutionDate(executionDate);
                return toSave;
            });

            MovementResponse response = movementService.registerMovement(
                    new BigDecimal("150.00"), "Compras da semana", MovementType.RETIRADA,
                    MERCADO.getMovementCategoryId(), wallet);

            ArgumentCaptor<Movement> captor = ArgumentCaptor.forClass(Movement.class);
            verify(movementRepository).save(captor.capture());
            Movement saved = captor.getValue();

            assertThat(saved.getMovedAmount()).isEqualByComparingTo("150.00");
            assertThat(saved.getDescription()).isEqualTo("Compras da semana");
            assertThat(saved.getMovementType()).isEqualTo(MovementType.RETIRADA);
            assertThat(saved.getMovementCategory()).isSameAs(MERCADO);
            assertThat(saved.getWallet()).isSameAs(wallet);

            assertThat(response.movementId()).isEqualTo(99L);
            assertThat(response.movedAmount()).isEqualByComparingTo("150.00");
            assertThat(response.executionDate()).isEqualTo(executionDate);
            assertThat(response.movementType()).isEqualTo(MovementType.RETIRADA);
            assertThat(response.movementCategory()).isEqualTo(new MovementCategoryResponse(3L, "Mercado", MovementType.RETIRADA));
            assertThat(response.description()).isEqualTo("Compras da semana");
        }

        @Test
        @DisplayName("Deve rejeitar categoria inexistente sem salvar nada")
        void shouldRejectUnknownCategory() {
            Wallet wallet = Wallet.builder().walletId(10L).balance(BigDecimal.TEN).build();

            when(movementCategoryService.getById(404L))
                    .thenThrow(new ResourceNotFoundException("Categoria de movimentação com id: 404 não encontrado"));

            assertThatThrownBy(() -> movementService.registerMovement(
                    BigDecimal.TEN, "Teste", MovementType.ENTRADA, 404L, wallet))
                    .isInstanceOf(ResourceNotFoundException.class);

            verify(movementRepository, never()).save(any());
        }

        @Test
        @DisplayName("Deve rejeitar categoria de retirada usada numa entrada, sem salvar nada")
        void shouldRejectCategoryOfTheOtherType() {
            Wallet wallet = Wallet.builder().walletId(10L).balance(BigDecimal.TEN).build();

            when(movementCategoryService.getById(MERCADO.getMovementCategoryId())).thenReturn(MERCADO);

            assertThatThrownBy(() -> movementService.registerMovement(
                    BigDecimal.TEN, "Teste", MovementType.ENTRADA, MERCADO.getMovementCategoryId(), wallet))
                    .isInstanceOf(BusinessRuleException.class)
                    .hasMessageContaining("Mercado");

            verify(movementRepository, never()).save(any());
        }

        @Test
        @DisplayName("Deve rejeitar categoria de entrada usada numa retirada, sem salvar nada")
        void shouldRejectIncomeCategoryInWithdrawal() {
            Wallet wallet = Wallet.builder().walletId(10L).balance(BigDecimal.TEN).build();

            when(movementCategoryService.getById(SALARIO.getMovementCategoryId())).thenReturn(SALARIO);

            assertThatThrownBy(() -> movementService.registerMovement(
                    BigDecimal.TEN, "Teste", MovementType.RETIRADA, SALARIO.getMovementCategoryId(), wallet))
                    .isInstanceOf(BusinessRuleException.class)
                    .hasMessageContaining("Salário");

            verify(movementRepository, never()).save(any());
        }

        @Test
        @DisplayName("Categoria sem tipo deve ser aceita tanto em entrada quanto em retirada")
        void shouldAcceptCategoryWithoutTypeInBothDirections() {
            Wallet wallet = Wallet.builder().walletId(10L).balance(BigDecimal.TEN).build();

            when(movementCategoryService.getById(INVESTIMENTOS.getMovementCategoryId())).thenReturn(INVESTIMENTOS);
            when(movementRepository.save(any(Movement.class))).thenAnswer(invocation -> invocation.getArgument(0));

            movementService.registerMovement(
                    BigDecimal.TEN, "Resgate", MovementType.ENTRADA, INVESTIMENTOS.getMovementCategoryId(), wallet);
            movementService.registerMovement(
                    BigDecimal.TEN, "Aporte", MovementType.RETIRADA, INVESTIMENTOS.getMovementCategoryId(), wallet);

            verify(movementRepository, times(2)).save(any(Movement.class));
        }
    }

    @Nested
    @DisplayName("Histórico de movimentações")
    class FindMovementHistory {

        @Test
        @DisplayName("Sem datas, deve devolver o histórico completo do usuário")
        void shouldReturnFullHistoryWhenNoDatesAreGiven() {
            Movement movement = Movement.builder().movementId(1L).build();
            MovementResponse dto = new MovementResponse(
                    1L, BigDecimal.TEN, null, MovementType.ENTRADA, responseOf(SALARIO), "Salário de novembro");

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findAllMovementsByUser(USER_ID, PAGEABLE))
                    .thenReturn(new PageImpl<>(List.of(movement), PAGEABLE, 1));
            when(movementMapper.toDto(movement)).thenReturn(dto);

            Page<MovementResponse> result = movementService.findMovementHistory(null, null, null, null, PAGEABLE);

            assertThat(result.getContent()).containsExactly(dto);
            assertThat(result.getTotalElements()).isEqualTo(1);
            verify(movementRepository, never()).findMovementsByDate(any(), any(), any(), any());
        }

        @Test
        @DisplayName("Com só a data inicial, deve lançar erro sem consultar o banco")
        void shouldRejectWhenOnlyInitialDateIsGiven() {
            assertThatThrownBy(() -> movementService.findMovementHistory(LocalDate.of(2026, 11, 1), null, null, null, PAGEABLE))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Com só a data final, deve lançar erro sem consultar o banco")
        void shouldRejectWhenOnlyFinalDateIsGiven() {
            assertThatThrownBy(() -> movementService.findMovementHistory(null, LocalDate.of(2026, 11, 30), null, null, PAGEABLE))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Com ordenação por campo não permitido, deve lançar erro sem consultar o banco")
        void shouldRejectSortByNotAllowedProperty() {
            Pageable sortedByUnknown = PageRequest.of(0, 20, Sort.by("xyz"));

            assertThatThrownBy(() -> movementService.findMovementHistory(null, null, null, null, sortedByUnknown))
                    .isInstanceOf(BusinessRuleException.class)
                    .hasMessageContaining("xyz");

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Com ordenação por campo permitido (valor), deve consultar normalmente")
        void shouldAcceptSortByAllowedProperty() {
            Pageable sortedByAmount = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "movedAmount"));

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findAllMovementsByUser(USER_ID, sortedByAmount))
                    .thenReturn(Page.empty(sortedByAmount));

            Page<MovementResponse> result = movementService.findMovementHistory(null, null, null, null, sortedByAmount);

            assertThat(result.getContent()).isEmpty();
            verify(movementRepository).findAllMovementsByUser(USER_ID, sortedByAmount);
        }

        @Test
        @DisplayName("Com a data inicial posterior à final, deve lançar erro sem consultar o banco")
        void shouldRejectWhenInitialDateIsAfterFinalDate() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);

            assertThatThrownBy(() -> movementService.findMovementHistory(
                    LocalDate.of(2026, 11, 18), LocalDate.of(2026, 11, 17), null, null, PAGEABLE))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Com período válido, deve buscar de meia-noite do início até meia-noite do dia seguinte ao fim")
        void shouldQueryHalfOpenIntervalForValidPeriod() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findMovementsByDate(any(), any(), any(), any()))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), null, null, PAGEABLE);

            verify(movementRepository).findMovementsByDate(
                    USER_ID,
                    LocalDateTime.of(2026, 11, 1, 0, 0),
                    LocalDateTime.of(2026, 12, 1, 0, 0),
                    PAGEABLE);
            verify(movementRepository, never()).findAllMovementsByUser(any(), any());
        }

        @Test
        @DisplayName("Com início e fim no mesmo dia, deve cobrir o dia inteiro")
        void shouldCoverTheWholeDayWhenInitialAndFinalAreTheSame() {
            LocalDate day = LocalDate.of(2026, 11, 17);

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findMovementsByDate(any(), any(), any(), any()))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(day, day, null, null, PAGEABLE);

            verify(movementRepository).findMovementsByDate(
                    USER_ID,
                    LocalDateTime.of(2026, 11, 17, 0, 0),
                    LocalDateTime.of(2026, 11, 18, 0, 0),
                    PAGEABLE);
        }

        @Test
        @DisplayName("Deve converter cada movimentação da página em DTO")
        void shouldMapEveryMovementOfThePage() {
            Movement first = Movement.builder().movementId(1L).build();
            Movement second = Movement.builder().movementId(2L).build();
            MovementResponse firstDto = new MovementResponse(
                    1L, BigDecimal.ONE, null, MovementType.ENTRADA, responseOf(SALARIO), "Salário");
            MovementResponse secondDto = new MovementResponse(
                    2L, BigDecimal.TWO, null, MovementType.RETIRADA, responseOf(LAZER), "Cinema");

            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findMovementsByDate(any(), any(), any(), any()))
                    .thenReturn(new PageImpl<>(List.of(first, second), PAGEABLE, 2));
            when(movementMapper.toDto(first)).thenReturn(firstDto);
            when(movementMapper.toDto(second)).thenReturn(secondDto);

            Page<MovementResponse> result = movementService.findMovementHistory(
                    LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), null, null, PAGEABLE);

            assertThat(result.getContent()).containsExactly(firstDto, secondDto);
        }

        @Test
        @DisplayName("Com tipo e categoria ao mesmo tempo, deve lançar erro sem consultar o banco")
        void shouldRejectWhenTypeAndCategoryAreGivenTogether() {
            assertThatThrownBy(() -> movementService.findMovementHistory(
                    LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), MovementType.RETIRADA, MERCADO.getMovementCategoryId(), PAGEABLE))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Com período e só o tipo, deve buscar por período e tipo")
        void shouldQueryByPeriodAndTypeWhenOnlyTypeIsGiven() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findMovementsByDateAndMovementType(any(), any(), any(), any(), any()))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(
                    LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), MovementType.ENTRADA, null, PAGEABLE);

            verify(movementRepository).findMovementsByDateAndMovementType(
                    USER_ID,
                    LocalDateTime.of(2026, 11, 1, 0, 0),
                    LocalDateTime.of(2026, 12, 1, 0, 0),
                    MovementType.ENTRADA,
                    PAGEABLE);
            verify(movementRepository, never()).findMovementsByDate(any(), any(), any(), any());
            verify(movementRepository, never()).findMovementsByDateAndMovementCategoryId(any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("Com período e só a categoria, deve buscar por período e categoria")
        void shouldQueryByPeriodAndCategoryWhenOnlyCategoryIsGiven() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findMovementsByDateAndMovementCategoryId(any(), any(), any(), any(), any()))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(
                    LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), null, MERCADO.getMovementCategoryId(), PAGEABLE);

            verify(movementRepository).findMovementsByDateAndMovementCategoryId(
                    USER_ID,
                    LocalDateTime.of(2026, 11, 1, 0, 0),
                    LocalDateTime.of(2026, 12, 1, 0, 0),
                    MERCADO.getMovementCategoryId(),
                    PAGEABLE);
            verify(movementRepository, never()).findMovementsByDate(any(), any(), any(), any());
            verify(movementRepository, never()).findMovementsByDateAndMovementType(any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("Sem datas e só com o tipo, deve buscar todo o histórico daquele tipo")
        void shouldQueryWholeHistoryByTypeWhenNoDatesAreGiven() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findAllMovementsByUserAndMovementType(USER_ID, MovementType.RETIRADA, PAGEABLE))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(null, null, MovementType.RETIRADA, null, PAGEABLE);

            verify(movementRepository).findAllMovementsByUserAndMovementType(USER_ID, MovementType.RETIRADA, PAGEABLE);
            verify(movementRepository, never()).findAllMovementsByUser(any(), any());
        }

        @Test
        @DisplayName("Sem datas e só com a categoria, deve buscar todo o histórico daquela categoria")
        void shouldQueryWholeHistoryByCategoryWhenNoDatesAreGiven() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.findAllMovementsByUserAndMovementCategoryId(USER_ID, LAZER.getMovementCategoryId(), PAGEABLE))
                    .thenReturn(Page.empty(PAGEABLE));

            movementService.findMovementHistory(null, null, null, LAZER.getMovementCategoryId(), PAGEABLE);

            verify(movementRepository).findAllMovementsByUserAndMovementCategoryId(USER_ID, LAZER.getMovementCategoryId(), PAGEABLE);
            verify(movementRepository, never()).findAllMovementsByUser(any(), any());
        }
    }

    @Nested
    @DisplayName("Análise de movimentações por período")
    class AnalyzeMovements {

        private static final LocalDate START = LocalDate.of(2026, 11, 1);
        private static final LocalDate END = LocalDate.of(2026, 11, 30);

        @Test
        @DisplayName("Com a data inicial posterior à final, deve lançar erro sem consultar nada")
        void shouldRejectWhenInitialDateIsAfterFinalDate() {
            assertThatThrownBy(() -> movementService.analyzeMovementsByMonth(
                    LocalDate.of(2026, 11, 18), LocalDate.of(2026, 11, 17)))
                    .isInstanceOf(BusinessRuleException.class);

            verifyNoInteractions(movementRepository);
        }

        @Test
        @DisplayName("Deve consultar os totais no intervalo [início 00:00, dia seguinte ao fim 00:00)")
        void shouldQueryHalfOpenInterval() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of());

            movementService.analyzeMovementsByMonth(START, END);

            verify(movementRepository).totalByCategory(
                    USER_ID,
                    LocalDateTime.of(2026, 11, 1, 0, 0),
                    LocalDateTime.of(2026, 12, 1, 0, 0));
        }

        @Test
        @DisplayName("Deve somar entradas e retiradas e calcular o percentual de cada categoria dentro do seu tipo")
        void shouldCalculateTotalsAndPercentagesByType() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of(
                    new TotalByCategory(responseOf(SALARIO), MovementType.ENTRADA, new BigDecimal("3000.00")),
                    new TotalByCategory(responseOf(RENDIMENTOS), MovementType.ENTRADA, new BigDecimal("1000.00")),
                    new TotalByCategory(responseOf(MERCADO), MovementType.RETIRADA, new BigDecimal("600.00")),
                    new TotalByCategory(responseOf(LAZER), MovementType.RETIRADA, new BigDecimal("400.00"))
            ));

            AnalysisMovementCategory analysis = movementService.analyzeMovementsByMonth(START, END);

            assertThat(analysis.totalAmount()).isEqualByComparingTo("5000.00");
            assertThat(analysis.income()).isEqualByComparingTo("4000.00");
            assertThat(analysis.withdrawal()).isEqualByComparingTo("1000.00");

            assertThat(percentageOf(analysis, SALARIO)).isEqualByComparingTo("75.00");
            assertThat(percentageOf(analysis, RENDIMENTOS)).isEqualByComparingTo("25.00");
            assertThat(percentageOf(analysis, MERCADO)).isEqualByComparingTo("60.00");
            assertThat(percentageOf(analysis, LAZER)).isEqualByComparingTo("40.00");
        }

        @Test
        @DisplayName("Deve repassar no detalhamento a categoria e o tipo vindos da consulta, na mesma ordem")
        void shouldKeepCategoryAndTypeOfEachTotal() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of(
                    new TotalByCategory(responseOf(MERCADO), MovementType.RETIRADA, new BigDecimal("600.00")),
                    new TotalByCategory(responseOf(SALARIO), MovementType.ENTRADA, new BigDecimal("3000.00"))
            ));

            AnalysisMovementCategory analysis = movementService.analyzeMovementsByMonth(START, END);

            assertThat(analysis.categoryBreakdown())
                    .extracting(PercentageMovementCategory::movementCategory, PercentageMovementCategory::movementType)
                    .containsExactly(
                            tuple(responseOf(MERCADO), MovementType.RETIRADA),
                            tuple(responseOf(SALARIO), MovementType.ENTRADA));
        }

        @Test
        @DisplayName("Deve arredondar o percentual com 2 casas, HALF_UP")
        void shouldRoundPercentageHalfUp() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of(
                    new TotalByCategory(responseOf(MERCADO), MovementType.RETIRADA, new BigDecimal("200.00")),
                    new TotalByCategory(responseOf(LAZER), MovementType.RETIRADA, new BigDecimal("100.00"))
            ));

            AnalysisMovementCategory analysis = movementService.analyzeMovementsByMonth(START, END);

            assertThat(percentageOf(analysis, MERCADO)).isEqualTo(new BigDecimal("66.67"));
            assertThat(percentageOf(analysis, LAZER)).isEqualTo(new BigDecimal("33.33"));
        }

        @Test
        @DisplayName("Sem movimentações no período, deve devolver totais zerados e detalhamento vazio")
        void shouldReturnZeroTotalsWhenThereAreNoMovements() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of());

            AnalysisMovementCategory analysis = movementService.analyzeMovementsByMonth(START, END);

            assertThat(analysis.totalAmount()).isEqualByComparingTo("0");
            assertThat(analysis.income()).isEqualByComparingTo("0");
            assertThat(analysis.withdrawal()).isEqualByComparingTo("0");
            assertThat(analysis.categoryBreakdown()).isEmpty();
        }

        @Test
        @DisplayName("Quando o total do tipo é zero, deve definir o percentual como 0 em vez de dividir por zero")
        void shouldNotDivideByZeroWhenTypeTotalIsZero() {
            when(authenticationService.extractAuthenticatedUserId()).thenReturn(USER_ID);
            when(movementRepository.totalByCategory(any(), any(), any())).thenReturn(List.of(
                    new TotalByCategory(responseOf(SALARIO), MovementType.ENTRADA, BigDecimal.ZERO)
            ));

            AnalysisMovementCategory analysis = movementService.analyzeMovementsByMonth(START, END);

            assertThat(percentageOf(analysis, SALARIO)).isEqualByComparingTo("0");
        }

        private BigDecimal percentageOf(AnalysisMovementCategory analysis, MovementCategory category) {
            return analysis.categoryBreakdown().stream()
                    .filter(item -> Objects.equals(
                            item.movementCategory().movementCategoryId(), category.getMovementCategoryId()))
                    .map(PercentageMovementCategory::percentage)
                    .findFirst()
                    .orElseThrow(() -> new AssertionError(
                            "Categoria " + category.getName() + " não encontrada na análise"));
        }
    }
}
