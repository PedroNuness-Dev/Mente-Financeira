import { TipoMovimentacao } from './Movimentacao';

/**
 * MovementCategoryResponse do backend (GET /api/movements/categories).
 * movementType null = a categoria vale para depósitos e retiradas.
 */
export interface Categoria {
  movementCategoryId: number;
  name: string;
  movementType: TipoMovimentacao | null;
}
