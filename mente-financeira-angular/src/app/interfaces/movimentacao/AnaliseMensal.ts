import { Categoria } from './Categoria';
import { TipoMovimentacao } from './Movimentacao';

/** PercentageMovementCategory do backend. */
export interface CategoriaAnalise {
  movementCategory: Categoria;
  movementType: TipoMovimentacao;
  totalAmount: number;
  /** Percentual dentro do próprio tipo (entradas ou saídas), de 0 a 100. */
  percentage: number;
}

/** AnalysisMovementCategory do backend (GET /movements/analysis). */
export interface AnaliseMensal {
  totalAmount: number;
  income: number;
  withdrawal: number;
  categoryBreakdown: CategoriaAnalise[];
}
