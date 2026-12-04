import { Movimentacao } from '../interfaces/movimentacao/Movimentacao';
import { lerDataHora } from './formatar-data';

/**
 * Níveis da conta ("jornada da mente"). Sobem pelo hábito de registrar, não pelo valor:
 * medir por dinheiro premiaria gastar mais e ganhar mais, e o app quer premiar a organização.
 */
export type IdNivel = 'curioso' | 'atento' | 'estrategista' | 'mente';

export interface NivelConta {
  id: IdNivel;
  nome: string;
  /** Frase curta de quem já está nesse nível. */
  frase: string;
  /** Mínimo de movimentações registradas. */
  registros: number;
  /** Mínimo de meses diferentes com pelo menos um registro. */
  meses: number;
}

export const NIVEIS: readonly NivelConta[] = [
  { id: 'curioso', nome: 'Curioso', frase: 'Deu o primeiro passo para entender o próprio dinheiro.', registros: 0, meses: 0 },
  { id: 'atento', nome: 'Atento', frase: 'Já registra o que entra e o que sai.', registros: 10, meses: 1 },
  { id: 'estrategista', nome: 'Estrategista', frase: 'Acompanha o dinheiro mês a mês.', registros: 50, meses: 2 },
  { id: 'mente', nome: 'Mente Financeira', frase: 'Registrar virou hábito. Você domina o seu dinheiro.', registros: 200, meses: 6 },
];

/** O que a pessoa já fez no app. */
export interface Habito {
  registros: number;
  meses: number;
}

export interface ProgressoNivel {
  nivel: NivelConta;
  /** Posição do nível, de 1 a NIVEIS.length. */
  posicao: number;
  proximo: NivelConta | null;
  /** 0 a 1: quanto falta para o próximo nível (1 no último). */
  progresso: number;
  /** Quanto falta de cada requisito do próximo nível (0 quando já cumpriu). */
  faltam: Habito;
}

/** Nível atual, próximo nível e o progresso até ele. */
export function calcularNivel(habito: Habito): ProgressoNivel {
  // Sobe enquanto cumprir os dois requisitos do nível seguinte
  let indice = 0;
  while (
    indice + 1 < NIVEIS.length &&
    habito.registros >= NIVEIS[indice + 1].registros &&
    habito.meses >= NIVEIS[indice + 1].meses
  ) {
    indice++;
  }

  const nivel = NIVEIS[indice];
  const proximo = NIVEIS[indice + 1] ?? null;
  if (!proximo) return { nivel, posicao: indice + 1, proximo, progresso: 1, faltam: { registros: 0, meses: 0 } };

  // Cada requisito vale metade da barra, medido a partir do nível atual
  const parte = (feito: number, de: number, ate: number) => (ate <= de ? 1 : Math.min(1, Math.max(0, (feito - de) / (ate - de))));
  const progresso =
    (parte(habito.registros, nivel.registros, proximo.registros) + parte(habito.meses, nivel.meses, proximo.meses)) / 2;

  return {
    nivel,
    posicao: indice + 1,
    proximo,
    progresso,
    faltam: {
      registros: Math.max(0, proximo.registros - habito.registros),
      meses: Math.max(0, proximo.meses - habito.meses),
    },
  };
}

/** Quantos meses diferentes (ano + mês) aparecem nas movimentações. */
export function mesesComRegistro(movimentacoes: Pick<Movimentacao, 'executionDate'>[]): number {
  const meses = new Set<string>();
  for (const m of movimentacoes) {
    const data = lerDataHora(m.executionDate);
    if (data) meses.add(`${data.getFullYear()}-${data.getMonth()}`);
  }
  return meses.size;
}

/** "Faltam 12 registros e 1 mês com registro" (ou só a parte que falta). */
export function textoFaltam(faltam: Habito): string {
  const partes: string[] = [];
  if (faltam.registros > 0) partes.push(faltam.registros === 1 ? '1 registro' : `${faltam.registros} registros`);
  if (faltam.meses > 0) partes.push(faltam.meses === 1 ? '1 mês com registro' : `${faltam.meses} meses com registro`);
  if (!partes.length) return '';
  return `Faltam ${partes.join(' e ')}`;
}
