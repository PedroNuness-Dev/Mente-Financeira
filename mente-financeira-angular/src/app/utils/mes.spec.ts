import { mesDaUrl, mesParaUrl, nomeDoMes, primeiroDiaDoMes, somarMeses, tomDoTipo, ultimoDiaDoMes } from './mes';

describe('mes', () => {
  it('acha o primeiro e o último dia do mês', () => {
    expect(primeiroDiaDoMes(new Date(2026, 1, 17, 15))).toEqual(new Date(2026, 1, 1));
    expect(ultimoDiaDoMes(new Date(2026, 1, 17))).toEqual(new Date(2026, 1, 28));
    expect(ultimoDiaDoMes(new Date(2028, 1, 3))).toEqual(new Date(2028, 1, 29));
  });

  it('soma meses atravessando o ano', () => {
    expect(somarMeses(new Date(2026, 0, 20), -1)).toEqual(new Date(2025, 11, 1));
    expect(somarMeses(new Date(2026, 11, 5), 1)).toEqual(new Date(2027, 0, 1));
  });

  it('dá o nome do mês em minúsculas', () => {
    expect(nomeDoMes(new Date(2026, 10, 1))).toBe('novembro');
  });

  it('vai e volta do formato da URL, recusando meses inválidos', () => {
    expect(mesParaUrl(new Date(2026, 2, 9))).toBe('2026-03');
    expect(mesDaUrl('2026-03')).toEqual(new Date(2026, 2, 1));
    expect(mesDaUrl('2026-13')).toBeNull();
    expect(mesDaUrl('março')).toBeNull();
    expect(mesDaUrl(null)).toBeNull();
  });

  it('dá o tom pelo tipo', () => {
    expect(tomDoTipo('ENTRADA')).toBe('entrada');
    expect(tomDoTipo('RETIRADA')).toBe('saida');
    expect(tomDoTipo(null)).toBeNull();
  });
});
