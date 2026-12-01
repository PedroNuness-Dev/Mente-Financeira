package com.pedronunesdev.MenteFinanceira.services.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.MovementCategory;
import com.pedronunesdev.MenteFinanceira.dto.movement.MovementCategoryResponse;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import com.pedronunesdev.MenteFinanceira.exception.ResourceNotFoundException;
import com.pedronunesdev.MenteFinanceira.repositories.movement.MovementCategoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class MovementCategoryService {

    private final MovementCategoryRepository movementCategoryRepository;

    public MovementCategoryResponse findById(Long movementCategoryId){

        log.info("Iniciando busca de categoria de movimentações, id buscado: {}", movementCategoryId);

        MovementCategory movementCategory = getById(movementCategoryId);

        return new MovementCategoryResponse(
                movementCategory.getMovementCategoryId(),
                movementCategory.getName(),
                movementCategory.getMovementType());
    }

    public MovementCategory getById(Long movementCategoryId){
        return movementCategoryRepository.findById(movementCategoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria de movimentação com id: "+ movementCategoryId+" não encontrado"));
    }

    public List<MovementCategoryResponse> findAllMovementCategories(MovementType type) {
        List<MovementCategory> categories = (type == null)
                ? movementCategoryRepository.findAll(Sort.by("name"))
                : movementCategoryRepository.findAvailableFor(type);
        return categories.stream()
                .map(movementCategory -> new MovementCategoryResponse(
                        movementCategory.getMovementCategoryId(),
                        movementCategory.getName(),
                        movementCategory.getMovementType()))
                .toList();
    }
}