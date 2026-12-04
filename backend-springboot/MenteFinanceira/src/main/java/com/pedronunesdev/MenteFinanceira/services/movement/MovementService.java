package com.pedronunesdev.MenteFinanceira.services.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.Movement;
import com.pedronunesdev.MenteFinanceira.domain.movement.MovementCategory;
import com.pedronunesdev.MenteFinanceira.domain.wallet.Wallet;
import com.pedronunesdev.MenteFinanceira.dto.movement.*;
import com.pedronunesdev.MenteFinanceira.dto.wallet.RollBackBalance;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import com.pedronunesdev.MenteFinanceira.exception.BusinessRuleException;
import com.pedronunesdev.MenteFinanceira.exception.ResourceNotFoundException;
import com.pedronunesdev.MenteFinanceira.mappers.movement.MovementMapper;
import com.pedronunesdev.MenteFinanceira.repositories.movement.MovementRepository;
import com.pedronunesdev.MenteFinanceira.services.auth.AuthenticationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class MovementService {

    private final MovementRepository movementRepository;
    private final AuthenticationService authenticationService;
    private final MovementMapper movementMapper;
    private final MovementCategoryService movementCategoryService;

    private static final Set<String> ALLOWED_SORT_PROPERTIES = Set.of("executionDate", "movedAmount");

    // Method consumed by WalletService, since a movement is only registered together with some action on the Wallet
    @Transactional
    public MovementResponse registerMovement(
            BigDecimal movedAmount,
            String description,
            MovementType movementType,
            Long movementCategoryId,
            Wallet wallet
    ){
        log.info("Registrando movimentação. tipo={}, categoria={}, walletId={}",
                movementType, movementCategoryId, wallet.getWalletId());
        log.debug("Valor da movimentação a registrar: {}", movedAmount);

        MovementCategory movementCategoryFound = movementCategoryService.getById(movementCategoryId);

        MovementType allowedType = movementCategoryFound.getMovementType();

        if (allowedType != null && allowedType != movementType) {
            throw new BusinessRuleException(
                    "A categoria " + movementCategoryFound.getName() + " não pode ser usada em " + movementType);
        }

        Movement movementToSave = Movement.builder()
                .description(description)
                .movedAmount(movedAmount)
                .movementType(movementType)
                .movementCategory(movementCategoryFound)
                .wallet(wallet)
                .build();

        Movement savedMovement = movementRepository.save(movementToSave);

        log.info("Movimentação registrada com sucesso. movementId={}, walletId={}",
                savedMovement.getMovementId(), wallet.getWalletId());

        return new MovementResponse(
                savedMovement.getMovementId(),
                savedMovement.getMovedAmount(),
                savedMovement.getExecutionDate(),
                savedMovement.getMovementType(),
                new MovementCategoryResponse(
                        movementCategoryFound.getMovementCategoryId(),
                        movementCategoryFound.getName(),
                        movementCategoryFound.getMovementType()),
                savedMovement.getDescription()
        );
    }

    @Transactional(readOnly = true)
    public Page<MovementResponse> findMovementHistory(LocalDate initialDate, LocalDate finalDate, MovementType movementType, Long movementCategory, Pageable pageable){

        validateDateRequest(initialDate,finalDate);

        validateTypeAndCategoryRequest(movementType, movementCategory);

        validateSort(pageable.getSort());

        Page<Movement> movements;

        Long userId = authenticationService.extractAuthenticatedUserId();

        log.info("Buscando histórico de movimentações. userId={}, inicio={}, fim={}, pagina={}, tamanho={}",
                userId, initialDate, finalDate, pageable.getPageNumber(), pageable.getPageSize());

        if (initialDate != null && finalDate != null){
            movements = findMovementByDate(userId, initialDate, finalDate, movementType, movementCategory ,pageable);
        }
        else{
            movements = findAllMovements(userId, movementType, movementCategory, pageable);
        }

        return movements.map(movementMapper::toDto);
    }

    @Transactional(readOnly = true)
    public AnalysisMovementCategory analyzeMovementsByMonth(LocalDate initialDate, LocalDate finalDate){

        validatePeriodDate(initialDate,finalDate);

        LocalDateTime initialDateFormatWithTime = formatInitialDate(initialDate);
        LocalDateTime finalDateFormatWithTime = formatFinalDate(finalDate);

        Long userId = authenticationService.extractAuthenticatedUserId();

        log.info("Gerando análise de movimentações. userId={}, inicio={}, fim={}",
                userId, initialDate, finalDate);

        List<TotalByCategory> categoryTotals =
                movementRepository.totalByCategory(userId, initialDateFormatWithTime, finalDateFormatWithTime);

        log.info("Categorias encontradas na consulta: {}", categoryTotals.size());

        if (categoryTotals.isEmpty()) {
            log.info("Nenhuma movimentação encontrada no período. userId={}, inicio={}, fimExclusivo={}",
                    userId, initialDateFormatWithTime, finalDateFormatWithTime);
        }

        BigDecimal grandTotal = sumTotals(categoryTotals, null);
        BigDecimal totalWithdrawal = sumTotals(categoryTotals, MovementType.RETIRADA);
        BigDecimal totalIncome = sumTotals(categoryTotals, MovementType.ENTRADA);

        log.debug("Totais calculados. userId={}, geral={}, entradas={}, retiradas={}",
                userId, grandTotal, totalIncome, totalWithdrawal);

        List<PercentageMovementCategory> categoryPercentages = categoryTotals.stream()
                .map(total -> {

                    BigDecimal totalForType = total.movementType() == MovementType.RETIRADA
                            ? totalWithdrawal
                            : totalIncome;

                    BigDecimal percentage;

                    if (totalForType.compareTo(BigDecimal.ZERO) == 0) {
                        log.warn("Total do tipo {} é zero; percentual da categoria {} definido como 0. userId={}",
                                total.movementType(), total.movementCategory(), userId);
                        percentage = BigDecimal.ZERO;
                    } else {
                        percentage = total.totalAmount()
                                .multiply(BigDecimal.valueOf(100))
                                .divide(totalForType, 2, RoundingMode.HALF_UP);
                    }

                    return new PercentageMovementCategory(
                            total.movementCategory(),
                            total.movementType(),
                            total.totalAmount(),
                            percentage
                    );
                })
                .toList();


        return new AnalysisMovementCategory(
                grandTotal,
                totalIncome,
                totalWithdrawal,
                categoryPercentages
        );
    }

    public SummaryMovements getSummaryMovementsByUser(){

        Long userId = authenticationService.extractAuthenticatedUserId();

        SummaryMovements summaryMovements = movementRepository.summarize(userId,MovementType.ENTRADA,MovementType.RETIRADA);

        log.info("Dados das movimentações do usuário {} buscada. movimentações: {}, meses com atividade: {}",
                userId, summaryMovements.movementCountTotal(), summaryMovements.activeMonths());

        return summaryMovements;
    }

    public RollBackBalance deleteMovementByIdAndWallet(Long movementId, Wallet wallet){

        Movement movement = movementRepository.findMovementByMovementIdAndWallet(movementId,wallet)
                .orElseThrow(() -> new ResourceNotFoundException("Movimento para a carteira não encontrado"));

        MovementType movementType = movement.getMovementType();

        BigDecimal transactionAmount = movement.getMovedAmount();

        movementRepository.delete(movement);

        return new RollBackBalance(movementType,transactionAmount);
    }

    private Page<Movement> findMovementByDate(Long userId, LocalDate initialDate, LocalDate finalDate,
                                                      MovementType movementType, Long movementCategory, Pageable pageable){

        validatePeriodDate(initialDate,finalDate);

        LocalDateTime initialDateFormatWithTime = formatInitialDate(initialDate);
        LocalDateTime finalDateFormatWithTime = formatFinalDate(finalDate);

        boolean isSearchMovementCategory = movementCategory != null;
        boolean isSearchMovementType = movementType != null;

        if (isSearchMovementType){
            Page<Movement> movements = movementRepository.findMovementsByDateAndMovementType(userId, initialDateFormatWithTime,
                    finalDateFormatWithTime, movementType,pageable);

            log.info("Histórico por período e por tipo retornado. userId={}, inicio={}, fim={}, tipo={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, initialDate, finalDate, movementType,movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        } else if (isSearchMovementCategory) {
            Page<Movement> movements = movementRepository.findMovementsByDateAndMovementCategoryId(userId, initialDateFormatWithTime,
                    finalDateFormatWithTime, movementCategory, pageable);

            log.info("Histórico por período e por tipo retornado. userId={}, inicio={}, fim={}, categoria={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, initialDate, finalDate, movementCategory,movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        }
        else {
            Page<Movement> movements = movementRepository.findMovementsByDate(userId, initialDateFormatWithTime, finalDateFormatWithTime, pageable);

            log.info("Histórico por período retornado. userId={}, inicio={}, fim={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, initialDate, finalDate, movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        }
    }

    private Page<Movement> findAllMovements(Long userId, MovementType movementType, Long movementCategory, Pageable pageable){

        boolean isSearchMovementCategory = movementCategory != null;
        boolean isSearchMovementType = movementType != null;

        if (isSearchMovementType){
            Page<Movement> movements = movementRepository.findAllMovementsByUserAndMovementType(userId, movementType, pageable);

            log.info("Histórico de movimentos retornado. userId={}, tipo={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, movementType,movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        } else if (isSearchMovementCategory) {
            Page<Movement> movements = movementRepository.findAllMovementsByUserAndMovementCategoryId(userId, movementCategory, pageable);

            log.info("Histórico de movimentos retornado. userId={}, categoria={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, movementCategory, movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        }
        else {
            Page<Movement> movements = movementRepository.findAllMovementsByUser(userId, pageable);

            log.info("Histórico de movimentos retornado. userId={}, registrosNaPagina={}, totalDeRegistros={}",
                    userId, movements.getNumberOfElements(), movements.getTotalElements());

            return movements;
        }
    }

    private LocalDateTime formatInitialDate(LocalDate initialDate){
        return initialDate.atStartOfDay();
    }

    private LocalDateTime formatFinalDate(LocalDate finalDate){
        return finalDate.plusDays(1).atStartOfDay();
    }

    private BigDecimal sumTotals(List<TotalByCategory> categoryTotals, MovementType movementType){
        if (movementType != null){
            return categoryTotals
                    .stream()
                    .filter(movement -> movement.movementType() == movementType)
                    .map(TotalByCategory::totalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
        }
        else {
            return categoryTotals
                    .stream()
                    .map(TotalByCategory::totalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
        }
    }

    private void validateDateRequest(LocalDate initialDate, LocalDate finalDate){
        if ((initialDate == null && finalDate != null) || (initialDate != null && finalDate == null)){
            log.warn("Requisição com apenas uma das datas informada. inicio={}, fim={}", initialDate, finalDate);
            throw new BusinessRuleException("As datas passadas para busca estão em desconformidade, as duas são obrigatórias para a busca");
        }
    }

    private void validateTypeAndCategoryRequest(MovementType movementType, Long movementCategory){
        if (movementCategory != null && movementType != null){
            log.warn("Requisição inválido, apenas um filtro é permitido por vez ");
            throw new BusinessRuleException("Os filtros passados para as movimentações quebram uma regra, apenas um filtro por vez, tipo ou categoria");
        }
    }

    private void validatePeriodDate(LocalDate initialDate, LocalDate finalDate){
        if (initialDate.isAfter(finalDate)){
            log.warn("Data inicial posterior à final. inicio={}, fim={}",
                    initialDate, finalDate);
            throw new BusinessRuleException("Data inicial não pode ser posterior à data final para busca");
        }
    }

    private void validateSort(Sort sort) {
        for (Sort.Order order : sort) {
            if (!ALLOWED_SORT_PROPERTIES.contains(order.getProperty())) {
                throw new BusinessRuleException("Ordenação não permitida: " + order.getProperty());
            }
        }
    }
}