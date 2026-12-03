import { AnaliseMensal, CategoriaAnalise } from '../interfaces/movimentacao/AnaliseMensal';
import { Categoria } from '../interfaces/movimentacao/Categoria';
import { TipoMovimentacao } from '../interfaces/movimentacao/Movimentacao';
import {
  humorDaVariacao,
  maiorAumento,
  montarRanking,
  resumirTipo,
  variacaoEntre,
} from './analise-categorias';

const MERCADO: Categoria = { movementCategoryId: 1, name: 'Mercado', movementType: 'RETIRADA' };
const LAZER: Categoria = { movementCategoryId: 2, name: 'Lazer', movementType: 'RETIRADA' };
const ALUGUEL: Categoria = { movementCategoryId: 3, name: 'Aluguel', movementType: 'RETIRADA' };
const SALARIO: Categoria = { movementCategoryId: 4, name: 'Salário', movementType: 'ENTRADA' };
const INVESTIMENTOS: Categoria = { movementCategoryId: 5, name: 'Investimentos', movementType: null };

const fatia = (categoria: Categoria, tipo: TipoMovimentacao, total: number, percentual = 0): CategoriaAnalise => ({
  movementCategory: categoria,
  movementType: tipo,
  totalAmount: total,
  percentage: percentual,
});

const analise = (income: number, withdrawal: number, fatias: CategoriaAnalise[]): AnaliseMensal => ({
  totalAmount: income + withdrawal,
  income,
  withdrawal,
  categoryBreakdown: fatias,
});

describe('variacaoEntre', () => {
  it('compara em centavos e dá a direção, o percentual e a diferença', () => {
    expect(variacaoEntre(0.3, 0.1 + 0.2)).toEqual({ direcao: 'igual' });
    expect(variacaoEntre(140, 100)).toEqual({ direcao: 'subiu', percentual: 40, diferenca: 40 });
    expect(variacaoEntre(75, 100)).toEqual({ direcao: 'caiu', percentual: 25, diferenca: 25 });
  });

  it('chama de "nova" o que não existia no mês anterior', () => {
    expect(variacaoEntre(50, 0)).toEqual({ direcao: 'nova' });
  });

  it('uma mudança pequena aparece como 1%, nunca 0%', () => {
    expect(variacaoEntre(1000.5, 1000)).toEqual({ direcao: 'subiu', percentual: 1, diferenca: 0.5 });
  });
});

describe('resumirTipo', () => {
  it('compara o total do tipo com o mês anterior', () => {
    const resumo = resumirTipo(analise(500, 300, []), analise(400, 200, []), 'RETIRADA');
    expect(resumo).toEqual({ total: 300, totalAnterior: 200, variacao: { direcao: 'subiu', percentual: 50, diferenca: 100 }, temBase: true });
  });

  it('sem nada no mês anterior, não há base para comparar', () => {
    expect(resumirTipo(analise(500, 300, []), null, 'ENTRADA').temBase).toBe(false);
  });
});

describe('montarRanking', () => {
  const atual = analise(1000, 600, [
    fatia(LAZER, 'RETIRADA', 100, 16.67),
    fatia(MERCADO, 'RETIRADA', 300, 50),
    fatia(INVESTIMENTOS, 'RETIRADA', 200, 33.33),
    fatia(INVESTIMENTOS, 'ENTRADA', 100, 10),
    fatia(SALARIO, 'ENTRADA', 900, 90),
  ]);
  const anterior = analise(900, 300, [fatia(MERCADO, 'RETIRADA', 200), fatia(LAZER, 'RETIRADA', 100)]);

  it('mostra só o tipo pedido, da maior para a menor, com a variação de cada uma', () => {
    const ranking = montarRanking(atual, anterior, 'RETIRADA');

    expect(ranking.map((l) => l.categoria.name)).toEqual(['Mercado', 'Investimentos', 'Lazer']);
    expect(ranking[0]).toMatchObject({ total: 300, percentual: 50, totalAnterior: 200, variacao: { direcao: 'subiu', percentual: 50 } });
    expect(ranking[1].variacao).toEqual({ direcao: 'nova' });
    expect(ranking[2].variacao).toEqual({ direcao: 'igual' });
  });

  it('uma categoria dos dois tipos entra em cada tipo só com o que se moveu nele', () => {
    const entradas = montarRanking(atual, anterior, 'ENTRADA');
    expect(entradas.map((l) => [l.categoria.name, l.total])).toEqual([
      ['Salário', 900],
      ['Investimentos', 100],
    ]);
  });

  it('sem análise, o ranking é vazio', () => {
    expect(montarRanking(null, null, 'RETIRADA')).toEqual([]);
  });
});

describe('maiorAumento', () => {
  it('acha a categoria que mais cresceu em reais, ignorando as novas', () => {
    const atual = analise(0, 900, [fatia(MERCADO, 'RETIRADA', 300), fatia(LAZER, 'RETIRADA', 400), fatia(ALUGUEL, 'RETIRADA', 200)]);
    const anterior = analise(0, 450, [fatia(MERCADO, 'RETIRADA', 100), fatia(LAZER, 'RETIRADA', 350)]);

    expect(maiorAumento(montarRanking(atual, anterior, 'RETIRADA'))?.categoria.name).toBe('Mercado');
  });

  it('sem nenhum aumento, não há destaque', () => {
    const atual = analise(0, 100, [fatia(MERCADO, 'RETIRADA', 100)]);
    expect(maiorAumento(montarRanking(atual, atual, 'RETIRADA'))).toBeNull();
  });
});

describe('humorDaVariacao', () => {
  it('mais entrada é bom; mais saída pede atenção', () => {
    const subiu = variacaoEntre(2, 1);
    const caiu = variacaoEntre(1, 2);
    expect(humorDaVariacao(subiu, 'ENTRADA')).toBe('bom');
    expect(humorDaVariacao(subiu, 'RETIRADA')).toBe('atencao');
    expect(humorDaVariacao(caiu, 'RETIRADA')).toBe('bom');
    expect(humorDaVariacao(caiu, 'ENTRADA')).toBe('atencao');
    expect(humorDaVariacao({ direcao: 'nova' }, 'RETIRADA')).toBe('neutro');
  });
});
