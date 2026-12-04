import { calcularNivel, mesesComRegistro, textoFaltam } from './jornada';

describe('calcularNivel', () => {
  it('começa como Curioso e mede o progresso até Atento pelos registros', () => {
    const p = calcularNivel({ registros: 5, meses: 1 });
    expect(p.nivel.nome).toBe('Curioso');
    expect(p.posicao).toBe(1);
    expect(p.proximo?.nome).toBe('Atento');
    // registros: 5 de 10 (metade); meses: 1 de 1 (cheio) -> (0,5 + 1) / 2
    expect(p.progresso).toBeCloseTo(0.75);
    expect(p.faltam).toEqual({ registros: 5, meses: 0 });
  });

  it('só sobe quando cumpre os dois requisitos: registros e meses', () => {
    expect(calcularNivel({ registros: 80, meses: 1 }).nivel.nome).toBe('Atento');
    expect(calcularNivel({ registros: 80, meses: 2 }).nivel.nome).toBe('Estrategista');
    expect(calcularNivel({ registros: 199, meses: 12 }).nivel.nome).toBe('Estrategista');
  });

  it('o progresso conta a partir do nível atual', () => {
    // Estrategista (50 / 2) -> Mente (200 / 6): 125 registros = metade; 4 meses = metade
    const p = calcularNivel({ registros: 125, meses: 4 });
    expect(p.progresso).toBeCloseTo(0.5);
    expect(p.faltam).toEqual({ registros: 75, meses: 2 });
  });

  it('no topo não há próximo nível e a barra fica cheia', () => {
    const p = calcularNivel({ registros: 500, meses: 10 });
    expect(p.nivel.nome).toBe('Mente Financeira');
    expect(p.posicao).toBe(4);
    expect(p.proximo).toBeNull();
    expect(p.progresso).toBe(1);
  });
});

describe('mesesComRegistro', () => {
  it('conta meses diferentes, separando o mesmo mês de anos diferentes', () => {
    expect(
      mesesComRegistro([
        { executionDate: '2026-12-03T10:00:00' },
        { executionDate: '2026-12-01T08:00:00' },
        { executionDate: '2026-11-20T08:00:00' },
        { executionDate: '2025-12-20T08:00:00' },
      ]),
    ).toBe(3);
    expect(mesesComRegistro([])).toBe(0);
  });
});

describe('textoFaltam', () => {
  it('junta o que falta, no singular ou plural', () => {
    expect(textoFaltam({ registros: 12, meses: 1 })).toBe('Faltam 12 registros e 1 mês com registro');
    expect(textoFaltam({ registros: 1, meses: 0 })).toBe('Faltam 1 registro');
    expect(textoFaltam({ registros: 0, meses: 3 })).toBe('Faltam 3 meses com registro');
    expect(textoFaltam({ registros: 0, meses: 0 })).toBe('');
  });
});
