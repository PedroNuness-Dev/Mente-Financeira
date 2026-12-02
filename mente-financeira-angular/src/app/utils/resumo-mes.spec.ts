import { calcularRitmo, encontrarDestaques, temBaseComparativo } from './resumo-mes';
import { AnaliseMensal } from '../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao } from '../interfaces/movimentacao/Movimentacao';

const analise = (income: number, withdrawal: number): AnaliseMensal => ({
  totalAmount: income + withdrawal,
  income,
  withdrawal,
  categoryBreakdown: [],
});

const mov = (movementId: number, movementType: Movimentacao['movementType'], movedAmount: number): Movimentacao => ({
  movementId,
  movementType,
  movedAmount,
  executionDate: '2026-12-01T10:00:00',
  movementCategory: { movementCategoryId: 1, name: 'Outros', movementType: null },
  description: 'teste',
});

describe('resumo do mês', () => {
  describe('temBaseComparativo', () => {
    it('sem dados do mês anterior, não há base', () => {
      expect(temBaseComparativo(null)).toBe(false);
      expect(temBaseComparativo(analise(0, 0))).toBe(false);
    });

    it('basta uma entrada ou uma saída no mês anterior', () => {
      expect(temBaseComparativo(analise(100, 0))).toBe(true);
      expect(temBaseComparativo(analise(0, 30))).toBe(true);
    });
  });

  describe('calcularRitmo', () => {
    it('média por dia e projeção das saídas para o mês inteiro', () => {
      // 10 de dezembro (31 dias): R$ 500 de saídas = R$ 50 por dia = R$ 1.550 no mês
      const ritmo = calcularRitmo(2000, 500, new Date(2026, 11, 10));

      expect(ritmo.diasNoMes).toBe(31);
      expect(ritmo.mediaDiaria).toBe(50);
      expect(ritmo.projecaoSaidas).toBe(1550);
      expect(ritmo.projecaoResultado).toBe(450);
      expect(ritmo.mostrarProjecao).toBe(true);
    });

    it('nos primeiros dias do mês a projeção fica escondida', () => {
      expect(calcularRitmo(0, 100, new Date(2026, 11, 2)).mostrarProjecao).toBe(false);
      expect(calcularRitmo(0, 100, new Date(2026, 11, 7)).mostrarProjecao).toBe(true);
    });

    it('fevereiro tem 28 dias fora de ano bissexto', () => {
      expect(calcularRitmo(0, 280, new Date(2027, 1, 14)).projecaoSaidas).toBe(560);
    });
  });

  describe('encontrarDestaques', () => {
    it('acha a maior entrada e a maior saída', () => {
      const destaques = encontrarDestaques([mov(1, 'ENTRADA', 100), mov(2, 'RETIRADA', 40), mov(3, 'ENTRADA', 300), mov(4, 'RETIRADA', 90)]);

      expect(destaques.maiorEntrada?.movementId).toBe(3);
      expect(destaques.maiorSaida?.movementId).toBe(4);
    });

    it('sem movimentações de um tipo, o destaque dele fica vazio', () => {
      const destaques = encontrarDestaques([mov(1, 'ENTRADA', 100)]);

      expect(destaques.maiorSaida).toBeNull();
    });
  });
});
