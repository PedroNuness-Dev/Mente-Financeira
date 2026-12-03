import { Categoria } from '../interfaces/movimentacao/Categoria';
import { Movimentacao } from '../interfaces/movimentacao/Movimentacao';
import { formatarDataIso, lerDataHora, rotuloDia } from './formatar-data';

/** Movimentações de um mesmo dia, na ordem em que chegaram (a mais nova primeiro). */
export interface GrupoDia {
  /** "2026-12-03": também serve de chave no @for. */
  chave: string;
  rotulo: string;
  itens: Movimentacao[];
}

/**
 * Agrupa por dia uma lista já ordenada por data (decrescente), como o backend devolve.
 * Páginas novas que continuam o mesmo dia caem no mesmo grupo.
 */
export function agruparPorDia(movimentacoes: Movimentacao[], hoje: Date = new Date()): GrupoDia[] {
  const grupos: GrupoDia[] = [];
  for (const mov of movimentacoes) {
    const data = lerDataHora(mov.executionDate);
    const chave = data ? formatarDataIso(data) : 'sem-data';
    let grupo = grupos.find((g) => g.chave === chave);
    if (!grupo) {
      grupo = { chave, rotulo: data ? rotuloDia(data, hoje) : 'Sem data', itens: [] };
      grupos.push(grupo);
    }
    grupo.itens.push(mov);
  }
  return grupos;
}

/** Categorias do filtro, separadas pelo tipo em que podem ser usadas. */
export interface CategoriasDoFiltro {
  deposito: Categoria[];
  retirada: Categoria[];
  ambos: Categoria[];
}

/**
 * Junta as listas de entrada e de retirada do backend (cada uma traz também as que valem
 * para os dois tipos, então essas vêm repetidas) e separa por tipo, em ordem alfabética.
 */
export function juntarCategorias(...listas: Categoria[][]): CategoriasDoFiltro {
  const porId = new Map<number, Categoria>();
  listas.flat().forEach((c) => porId.set(c.movementCategoryId, c));
  const todas = [...porId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return {
    deposito: todas.filter((c) => c.movementType === 'ENTRADA'),
    retirada: todas.filter((c) => c.movementType === 'RETIRADA'),
    ambos: todas.filter((c) => c.movementType === null),
  };
}

/** O que acontece com o saldo ao excluir uma movimentação. */
export interface EfeitoExclusao {
  /** true = o valor sai do saldo (era um depósito); false = volta para o saldo (era uma retirada). */
  sai: boolean;
  /** Saldo depois da exclusão; null se o saldo atual não é conhecido. */
  saldoDepois: number | null;
}

/** Excluir um depósito tira o valor do saldo; excluir uma retirada devolve o valor (estorno). */
export function efeitoExclusao(mov: Movimentacao, saldoAtual: number | null): EfeitoExclusao {
  const sai = mov.movementType === 'ENTRADA';
  if (saldoAtual === null) return { sai, saldoDepois: null };
  // Em centavos, para não acumular erro de ponto flutuante (0,1 + 0,2...)
  const centavos = Math.round(saldoAtual * 100) + (sai ? -1 : 1) * Math.round(mov.movedAmount * 100);
  return { sai, saldoDepois: centavos / 100 };
}
