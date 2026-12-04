import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { MovimentacaoService } from './movimentacao-service';

const API = 'http://localhost:8080/api/user/wallet/movements';

describe('MovimentacaoService', () => {
  let service: MovimentacaoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MovimentacaoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('analisa o período mandando as duas datas em ISO', () => {
    service.analisarPeriodo(new Date(2026, 10, 3), new Date(2026, 10, 9)).subscribe();

    const req = httpMock.expectOne((r) => r.url === `${API}/analysis`);
    expect(req.request.params.get('initialDate')).toBe('2026-11-03');
    expect(req.request.params.get('finalDate')).toBe('2026-11-09');
    req.flush({});
  });

  it('analisa o mês inteiro, do dia 1 ao último dia', () => {
    service.analisarMes(2, 2028).subscribe(); // 2028 é bissexto

    const req = httpMock.expectOne((r) => r.url === `${API}/analysis`);
    expect(req.request.params.get('initialDate')).toBe('2028-02-01');
    expect(req.request.params.get('finalDate')).toBe('2028-02-29');
    req.flush({});
  });

  it('dezembro termina no dia 31 do mesmo ano', () => {
    service.analisarMes(12, 2026).subscribe();

    const req = httpMock.expectOne((r) => r.url === `${API}/analysis`);
    expect(req.request.params.get('initialDate')).toBe('2026-12-01');
    expect(req.request.params.get('finalDate')).toBe('2026-12-31');
    req.flush({});
  });

  it('busca as últimas movimentações sem filtro de período', () => {
    let resultado: unknown[] | undefined;
    service.buscarUltimas(5).subscribe((lista) => (resultado = lista));

    const req = httpMock.expectOne((r) => r.url === API);
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('5');
    expect(req.request.params.has('initialDate')).toBe(false);
    req.flush({ content: [{ movementId: 1 }], page: { size: 5, number: 0, totalElements: 1, totalPages: 1 } });

    expect(resultado).toEqual([{ movementId: 1 }]);
  });

  it('busca o resumo de todo o histórico numa requisição só', () => {
    let resultado: unknown;
    service.buscarResumo().subscribe((r) => (resultado = r));

    const req = httpMock.expectOne(`${API}/summary`);
    expect(req.request.method).toBe('GET');
    const resumo = {
      totalIncome: 1250.5,
      totalWithdrawal: 80,
      movementCountTotal: 3,
      movementCountWithdrawal: 1,
      movementCountDeposit: 2,
      activeMonths: 1,
    };
    req.flush(resumo);

    expect(resultado).toEqual(resumo);
  });

  it('busca as movimentações de um período ordenadas por valor, com o tamanho pedido', () => {
    service.buscarDoPeriodo(new Date(2026, 11, 1), new Date(2026, 11, 31), 50, 'movedAmount,desc').subscribe();

    const req = httpMock.expectOne((r) => r.url === API);
    expect(req.request.params.get('initialDate')).toBe('2026-12-01');
    expect(req.request.params.get('finalDate')).toBe('2026-12-31');
    expect(req.request.params.get('size')).toBe('50');
    expect(req.request.params.get('sort')).toBe('movedAmount,desc');
    req.flush({ content: [], page: { size: 50, number: 0, totalElements: 0, totalPages: 0 } });
  });

  describe('buscarHistorico', () => {
    const base = { inicio: new Date(2026, 11, 1), fim: new Date(2026, 11, 31), pagina: 2, tamanho: 20 };

    it('manda o período, a página e a ordenação por data, sem filtros quando não há', () => {
      service.buscarHistorico(base).subscribe();

      const req = httpMock.expectOne((r) => r.url === API);
      expect(req.request.params.get('initialDate')).toBe('2026-12-01');
      expect(req.request.params.get('finalDate')).toBe('2026-12-31');
      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('size')).toBe('20');
      expect(req.request.params.get('sort')).toBe('executionDate,desc');
      expect(req.request.params.has('movementType')).toBe(false);
      expect(req.request.params.has('movementCategory')).toBe(false);
      req.flush({ content: [] });
    });

    it('filtra por tipo', () => {
      service.buscarHistorico({ ...base, tipo: 'RETIRADA' }).subscribe();

      const req = httpMock.expectOne((r) => r.url === API);
      expect(req.request.params.get('movementType')).toBe('RETIRADA');
      req.flush({ content: [] });
    });

    it('com categoria, manda só a categoria (o backend aceita um filtro por vez)', () => {
      service.buscarHistorico({ ...base, tipo: 'ENTRADA', categoriaId: 9 }).subscribe();

      const req = httpMock.expectOne((r) => r.url === API);
      expect(req.request.params.get('movementCategory')).toBe('9');
      expect(req.request.params.has('movementType')).toBe(false);
      req.flush({ content: [] });
    });
  });

  it('exclui a movimentação pelo endpoint que desfaz o efeito no saldo', () => {
    service.excluir(42).subscribe();

    const req = httpMock.expectOne('http://localhost:8080/api/user/wallet/rollback/movement/42');
    expect(req.request.method).toBe('PUT');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
