import { AnaliseMensal } from '../interfaces/movimentacao/AnaliseMensal';
import { Categoria } from '../interfaces/movimentacao/Categoria';
import { TipoMovimentacao } from '../interfaces/movimentacao/Movimentacao';

/** Como um valor mudou de um mês para o outro. `percentual` é sempre positivo (a direção diz o sinal). */
export type Variacao =
  | { direcao: 'igual' }
  | { direcao: 'nova' }
  | { direcao: 'subiu' | 'caiu'; percentual: number; diferenca: number };

/** Uma categoria no ranking do mês. */
export interface LinhaCategoria {
  categoria: Categoria;
  total: number;
  /** Fatia dentro do próprio tipo (o backend calcula sobre o total de entradas ou de saídas), de 0 a 100. */
  percentual: number;
  totalAnterior: number;
  variacao: Variacao;
}

export interface ResumoTipo {
  total: number;
  totalAnterior: number;
  variacao: Variacao;
  /** O mês anterior teve movimentação deste tipo: só então comparar faz sentido. */
  temBase: boolean;
}

const centavos = (valor: number) => Math.round(valor * 100);

/** Variação de `anterior` para `atual`, em centavos (sem erro de ponto flutuante). */
export function variacaoEntre(atual: number, anterior: number): Variacao {
  const a = centavos(atual);
  const b = centavos(anterior);
  if (a === b) return { direcao: 'igual' };
  if (b === 0) return { direcao: 'nova' };
  // Abaixo de 1% ainda é uma mudança: não mostrar "0%"
  const percentual = Math.max(1, Math.round((Math.abs(a - b) / b) * 100));
  return { direcao: a > b ? 'subiu' : 'caiu', percentual, diferenca: Math.abs(a - b) / 100 };
}

function totalDoTipo(analise: AnaliseMensal | null, tipo: TipoMovimentacao): number {
  if (!analise) return 0;
  return tipo === 'ENTRADA' ? analise.income : analise.withdrawal;
}

/** Total do tipo no mês, comparado ao mês anterior. */
export function resumirTipo(atual: AnaliseMensal | null, anterior: AnaliseMensal | null, tipo: TipoMovimentacao): ResumoTipo {
  const total = totalDoTipo(atual, tipo);
  const totalAnterior = totalDoTipo(anterior, tipo);
  return { total, totalAnterior, variacao: variacaoEntre(total, totalAnterior), temBase: centavos(totalAnterior) > 0 };
}

/**
 * Categorias do tipo com movimentação no mês, da maior para a menor (empate: ordem alfabética).
 * Uma categoria que vale para os dois tipos aparece em cada tipo só com o que se moveu nele.
 */
export function montarRanking(atual: AnaliseMensal | null, anterior: AnaliseMensal | null, tipo: TipoMovimentacao): LinhaCategoria[] {
  const doTipo = (analise: AnaliseMensal | null) =>
    (analise?.categoryBreakdown ?? []).filter((c) => c.movementType === tipo && centavos(c.totalAmount) > 0);
  const anteriores = new Map(doTipo(anterior).map((c) => [c.movementCategory.movementCategoryId, c.totalAmount]));

  return doTipo(atual)
    .map((c) => {
      const totalAnterior = anteriores.get(c.movementCategory.movementCategoryId) ?? 0;
      return {
        categoria: c.movementCategory,
        total: c.totalAmount,
        percentual: c.percentage,
        totalAnterior,
        variacao: variacaoEntre(c.totalAmount, totalAnterior),
      };
    })
    .sort((x, y) => y.total - x.total || x.categoria.name.localeCompare(y.categoria.name, 'pt-BR'));
}

/** A categoria que mais cresceu em reais de um mês para o outro (só entre as que já existiam no mês anterior). */
export function maiorAumento(ranking: LinhaCategoria[]): LinhaCategoria | null {
  const aumento = (linha: LinhaCategoria) => (linha.variacao.direcao === 'subiu' ? linha.variacao.diferenca : 0);
  return ranking.reduce<LinhaCategoria | null>((maior, linha) => (aumento(linha) > (maior ? aumento(maior) : 0) ? linha : maior), null);
}

/**
 * Se subir é bom para o tipo: mais entrada é bom, mais saída pede atenção.
 * Devolve o "humor" da variação para a cor (sempre acompanhada de seta e texto).
 */
export function humorDaVariacao(variacao: Variacao, tipo: TipoMovimentacao): 'bom' | 'atencao' | 'neutro' {
  if (variacao.direcao === 'igual' || variacao.direcao === 'nova') return 'neutro';
  const subiu = variacao.direcao === 'subiu';
  return subiu === (tipo === 'ENTRADA') ? 'bom' : 'atencao';
}
