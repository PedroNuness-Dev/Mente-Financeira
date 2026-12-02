import { AnaliseMensal } from '../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao } from '../interfaces/movimentacao/Movimentacao';

/** A projeção do mês só aparece a partir deste dia: antes disso, poucos dias distorcem a média. */
export const DIA_MINIMO_PROJECAO = 7;

/**
 * Se o mês anterior serve de base para comparar: precisa ter tido alguma entrada ou saída.
 * Sem isso, o card de comparação não aparece (mostrar "sem base" em tudo não ajuda ninguém).
 */
export function temBaseComparativo(anterior: AnaliseMensal | null | undefined): boolean {
  return !!anterior && (anterior.income > 0 || anterior.withdrawal > 0);
}

export interface RitmoDoMes {
  diaAtual: number;
  diasNoMes: number;
  /** Saídas do mês divididas pelos dias já passados (contando hoje). */
  mediaDiaria: number;
  /** Saídas estimadas para o mês inteiro, se o ritmo continuar. */
  projecaoSaidas: number;
  /** Entradas do mês menos a projeção de saídas (entradas futuras não são estimadas). */
  projecaoResultado: number;
  /** false nos primeiros dias do mês, quando a projeção ainda não é confiável. */
  mostrarProjecao: boolean;
}

/** Ritmo de gastos do mês de `hoje`, a partir das entradas e saídas acumuladas até agora. */
export function calcularRitmo(entradas: number, saidas: number, hoje: Date): RitmoDoMes {
  const diaAtual = hoje.getDate();
  // Dia 0 do mês seguinte = último dia deste mês
  const diasNoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
  const mediaDiaria = saidas / diaAtual;
  const projecaoSaidas = mediaDiaria * diasNoMes;

  return {
    diaAtual,
    diasNoMes,
    mediaDiaria,
    projecaoSaidas,
    projecaoResultado: entradas - projecaoSaidas,
    mostrarProjecao: diaAtual >= DIA_MINIMO_PROJECAO,
  };
}

export interface DestaquesDoMes {
  maiorEntrada: Movimentacao | null;
  maiorSaida: Movimentacao | null;
}

/** Maior entrada e maior saída entre as movimentações informadas (em qualquer ordem). */
export function encontrarDestaques(movimentacoes: Movimentacao[]): DestaquesDoMes {
  const maior = (tipo: Movimentacao['movementType']) =>
    movimentacoes
      .filter((mov) => mov.movementType === tipo)
      .reduce<Movimentacao | null>((atual, mov) => (!atual || mov.movedAmount > atual.movedAmount ? mov : atual), null);

  return { maiorEntrada: maior('ENTRADA'), maiorSaida: maior('RETIRADA') };
}
