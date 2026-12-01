import { Categoria } from '../interfaces/movimentacao/Categoria';
import { normalizarTexto } from './texto';

/** Nome da categoria usada no depósito inicial da carteira (semeada pela migration V3 do backend). */
const NOME_CATEGORIA_INICIAL = 'deposito';

/**
 * Categoria do depósito inicial ao criar a carteira: "Depósito", se existir;
 * senão a primeira só de entrada; senão a primeira da lista. null se a lista vier vazia.
 */
export function escolherCategoriaInicial(categorias: Categoria[]): Categoria | null {
  return (
    categorias.find((c) => normalizarTexto(c.name) === NOME_CATEGORIA_INICIAL) ??
    categorias.find((c) => c.movementType === 'ENTRADA') ??
    categorias[0] ??
    null
  );
}
