import { TipoMovimentacao } from '../interfaces/movimentacao/Movimentacao';

/** Meia-noite do dia 1 do mês da data. */
export function primeiroDiaDoMes(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), 1);
}

/** Meia-noite do último dia do mês da data (dia 0 do mês seguinte). */
export function ultimoDiaDoMes(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth() + 1, 0);
}

/** Primeiro dia do mês, `passo` meses antes (negativo) ou depois (positivo). */
export function somarMeses(data: Date, passo: number): Date {
  return new Date(data.getFullYear(), data.getMonth() + passo, 1);
}

/** "dezembro", "novembro"... (minúsculo, para o meio de frases). */
export function nomeDoMes(data: Date): string {
  return data.toLocaleDateString('pt-BR', { month: 'long' });
}

/** "2026-12": o mês num formato curto para a URL. */
export function mesParaUrl(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

/** Lê "2026-12" da URL; null se o texto não for um mês válido. */
export function mesDaUrl(texto: string | null | undefined): Date | null {
  const partes = /^(\d{4})-(\d{2})$/.exec(texto ?? '');
  if (!partes) return null;
  const mes = Number(partes[2]);
  if (mes < 1 || mes > 12) return null;
  return new Date(Number(partes[1]), mes - 1, 1);
}

/** Tom usado nos controles que mudam com o tipo: verde para entrada, dourado para saída. */
export function tomDoTipo(tipo: TipoMovimentacao | null): 'entrada' | 'saida' | null {
  if (tipo === 'ENTRADA') return 'entrada';
  if (tipo === 'RETIRADA') return 'saida';
  return null;
}
