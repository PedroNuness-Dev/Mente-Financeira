import { Categoria } from '../interfaces/movimentacao/Categoria';
import { Movimentacao, TipoMovimentacao } from '../interfaces/movimentacao/Movimentacao';
import { agruparPorDia, efeitoExclusao, juntarCategorias } from './historico';

const mov = (id: number, data: string, tipo: TipoMovimentacao = 'RETIRADA', valor = 10): Movimentacao => ({
  movementId: id,
  movedAmount: valor,
  executionDate: data,
  movementType: tipo,
  movementCategory: { movementCategoryId: 1, name: 'Mercado', movementType: 'RETIRADA' },
  description: null,
});

const cat = (id: number, name: string, movementType: TipoMovimentacao | null): Categoria => ({
  movementCategoryId: id,
  name,
  movementType,
});

describe('agruparPorDia', () => {
  const hoje = new Date(2026, 11, 3, 12, 0);

  it('agrupa por dia mantendo a ordem de chegada e dá nome aos dias', () => {
    const grupos = agruparPorDia(
      [mov(1, '2026-12-03T18:00:00'), mov(2, '2026-12-03T08:00:00'), mov(3, '2026-12-02T23:00:00'), mov(4, '2026-11-27T10:00:00')],
      hoje,
    );

    expect(grupos.map((g) => g.rotulo)).toEqual(['Hoje', 'Ontem', 'Sexta, 27 de novembro']);
    expect(grupos[0].itens.map((m) => m.movementId)).toEqual([1, 2]);
    expect(grupos[0].chave).toBe('2026-12-03');
  });

  it('devolve lista vazia sem movimentações', () => {
    expect(agruparPorDia([], hoje)).toEqual([]);
  });
});

describe('juntarCategorias', () => {
  it('tira as repetidas (as que valem para os dois tipos) e separa por tipo, em ordem alfabética', () => {
    const outros = cat(9, 'Outros', null);
    const resultado = juntarCategorias(
      [cat(2, 'Salário', 'ENTRADA'), cat(1, 'Depósito', 'ENTRADA'), outros],
      [cat(5, 'Mercado', 'RETIRADA'), cat(4, 'Alimentação', 'RETIRADA'), outros],
    );

    expect(resultado.deposito.map((c) => c.name)).toEqual(['Depósito', 'Salário']);
    expect(resultado.retirada.map((c) => c.name)).toEqual(['Alimentação', 'Mercado']);
    expect(resultado.ambos).toEqual([outros]);
  });
});

describe('efeitoExclusao', () => {
  it('excluir um depósito tira o valor do saldo', () => {
    expect(efeitoExclusao(mov(1, '2026-12-03', 'ENTRADA', 100), 250)).toEqual({ sai: true, saldoDepois: 150 });
  });

  it('excluir uma retirada devolve o valor ao saldo, sem erro de centavos', () => {
    expect(efeitoExclusao(mov(1, '2026-12-03', 'RETIRADA', 0.2), 0.1)).toEqual({ sai: false, saldoDepois: 0.3 });
  });

  it('pode deixar o saldo negativo (é permitido pelo produto)', () => {
    expect(efeitoExclusao(mov(1, '2026-12-03', 'ENTRADA', 80), 50).saldoDepois).toBe(-30);
  });

  it('sem saldo conhecido, só diz a direção', () => {
    expect(efeitoExclusao(mov(1, '2026-12-03', 'RETIRADA'), null)).toEqual({ sai: false, saldoDepois: null });
  });
});
