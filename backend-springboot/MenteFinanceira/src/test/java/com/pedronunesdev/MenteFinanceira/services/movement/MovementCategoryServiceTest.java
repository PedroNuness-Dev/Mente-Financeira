package com.pedronunesdev.MenteFinanceira.services.movement;

import com.pedronunesdev.MenteFinanceira.domain.movement.MovementCategory;
import com.pedronunesdev.MenteFinanceira.dto.movement.MovementCategoryResponse;
import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import com.pedronunesdev.MenteFinanceira.exception.ResourceNotFoundException;
import com.pedronunesdev.MenteFinanceira.repositories.movement.MovementCategoryRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MovementCategoryServiceTest {

    private static final MovementCategory SALARIO =
            MovementCategory.builder().movementCategoryId(1L).name("Salário").movementType(MovementType.ENTRADA).build();
    private static final MovementCategory MERCADO =
            MovementCategory.builder().movementCategoryId(3L).name("Mercado").movementType(MovementType.RETIRADA).build();
    private static final MovementCategory OUTROS =
            MovementCategory.builder().movementCategoryId(19L).name("Outros").movementType(null).build();

    @Mock
    private MovementCategoryRepository movementCategoryRepository;
    @InjectMocks
    private MovementCategoryService movementCategoryService;

    @Nested
    @DisplayName("Listagem de categorias")
    class FindAll {

        @Test
        @DisplayName("Sem tipo, deve devolver todas as categorias ordenadas pelo nome, convertidas em DTO")
        void shouldReturnEveryCategorySortedByNameWhenNoTypeIsGiven() {
            when(movementCategoryRepository.findAll(Sort.by("name"))).thenReturn(List.of(MERCADO, OUTROS, SALARIO));

            List<MovementCategoryResponse> result = movementCategoryService.findAllMovementCategories(null);

            assertThat(result).containsExactly(
                    new MovementCategoryResponse(3L, "Mercado", MovementType.RETIRADA),
                    new MovementCategoryResponse(19L, "Outros", null),
                    new MovementCategoryResponse(1L, "Salário", MovementType.ENTRADA));
            verify(movementCategoryRepository, never()).findAvailableFor(any());
        }

        @Test
        @DisplayName("Com tipo, deve buscar só as categorias daquele tipo e as que valem para os dois")
        void shouldReturnOnlyCategoriesAvailableForTheGivenType() {
            when(movementCategoryRepository.findAvailableFor(MovementType.RETIRADA)).thenReturn(List.of(MERCADO, OUTROS));

            List<MovementCategoryResponse> result = movementCategoryService.findAllMovementCategories(MovementType.RETIRADA);

            assertThat(result).containsExactly(
                    new MovementCategoryResponse(3L, "Mercado", MovementType.RETIRADA),
                    new MovementCategoryResponse(19L, "Outros", null));
            verify(movementCategoryRepository, never()).findAll(any(Sort.class));
        }

        @Test
        @DisplayName("Sem categorias no banco, deve devolver lista vazia")
        void shouldReturnEmptyListWhenThereAreNoCategories() {
            when(movementCategoryRepository.findAll(Sort.by("name"))).thenReturn(List.of());

            assertThat(movementCategoryService.findAllMovementCategories(null)).isEmpty();
        }
    }

    @Nested
    @DisplayName("Busca por id")
    class FindById {

        @Test
        @DisplayName("findById deve devolver a categoria encontrada como DTO, com o tipo")
        void findByIdShouldReturnDto() {
            when(movementCategoryRepository.findById(3L)).thenReturn(Optional.of(MERCADO));

            assertThat(movementCategoryService.findById(3L))
                    .isEqualTo(new MovementCategoryResponse(3L, "Mercado", MovementType.RETIRADA));
        }

        @Test
        @DisplayName("getById deve devolver a própria entidade, para ser associada à movimentação")
        void getByIdShouldReturnEntity() {
            when(movementCategoryRepository.findById(3L)).thenReturn(Optional.of(MERCADO));

            assertThat(movementCategoryService.getById(3L)).isSameAs(MERCADO);
        }

        @Test
        @DisplayName("Com id inexistente, deve lançar ResourceNotFoundException informando o id")
        void shouldThrowWhenCategoryDoesNotExist() {
            when(movementCategoryRepository.findById(404L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> movementCategoryService.getById(404L))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("404");
        }

        @Test
        @DisplayName("findById com id inexistente também deve lançar ResourceNotFoundException")
        void findByIdShouldThrowWhenCategoryDoesNotExist() {
            when(movementCategoryRepository.findById(404L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> movementCategoryService.findById(404L))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }
}
