/** Ignora acentos, maiúsculas e espaços nas pontas: "  Saúde " -> "saude". */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
