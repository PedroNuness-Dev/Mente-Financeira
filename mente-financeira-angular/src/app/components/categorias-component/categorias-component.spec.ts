import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { CategoriasComponent } from './categorias-component';
import { AnaliseMensal, CategoriaAnalise } from '../../interfaces/movimentacao/AnaliseMensal';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { formatarDataIso } from '../../utils/formatar-data';

const API = 'http://localhost:8080/api/user/wallet';
const URL_HISTORICO = `${API}/movements`;
const URL_ANALISE = `${URL_HISTORICO}/analysis`;

const MERCADO: Categoria = { movementCategoryId: 1, name: 'Mercado', movementType: 'RETIRADA' };
const LAZER: Categoria = { movementCategoryId: 2, name: 'Lazer', movementType: 'RETIRADA' };
const SALARIO: Categoria = { movementCategoryId: 4, name: 'Salário', movementType: 'ENTRADA' };
const INVESTIMENTOS: Categoria = { movementCategoryId: 5, name: 'Investimentos', movementType: null };

const fatia = (categoria: Categoria, tipo: TipoMovimentacao, total: number, percentual: number): CategoriaAnalise => ({
  movementCategory: categoria,
  movementType: tipo,
  totalAmount: total,
  percentage: percentual,
});

const analise = (income: number, withdrawal: number, fatias: CategoriaAnalise[] = []): AnaliseMensal => ({
  totalAmount: income + withdrawal,
  income,
  withdrawal,
  categoryBreakdown: fatias,
});

const mov = (id: number, categoria: Categoria, tipo: TipoMovimentacao): Movimentacao => ({
  movementId: id,
  movedAmount: 10,
  executionDate: '2026-12-03T10:00:00',
  movementType: tipo,
  movementCategory: categoria,
  description: null,
});

const pagina = (content: Movimentacao[]) => ({ content, page: { size: 30, number: 0, totalElements: content.length, totalPages: 1 } });

describe('CategoriasComponent', () => {
  let component: CategoriasComponent;
  let fixture: ComponentFixture<CategoriasComponent>;
  let httpMock: HttpTestingController;

  const hoje = new Date();
  const inicioDoMes = formatarDataIso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const inicioDoAnterior = formatarDataIso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));
  const ehAnalise = (inicio: string) => (req: HttpRequest<unknown>) => req.url === URL_ANALISE && req.params.get('initialDate') === inicio;
  const ehHistorico = (req: HttpRequest<unknown>) => req.url === URL_HISTORICO;

  const ESTE_MES = analise(1000, 600, [
    fatia(LAZER, 'RETIRADA', 100, 16.67),
    fatia(MERCADO, 'RETIRADA', 300, 50),
    fatia(INVESTIMENTOS, 'RETIRADA', 200, 33.33),
    fatia(SALARIO, 'ENTRADA', 1000, 100),
  ]);
  const MES_PASSADO = analise(900, 400, [fatia(MERCADO, 'RETIRADA', 200, 50), fatia(LAZER, 'RETIRADA', 200, 50)]);

  /** Confirma a carteira e responde as duas análises. */
  async function abrir(atual = ESTE_MES, anterior = MES_PASSADO) {
    httpMock.expectOne(`${API}/check`).flush({ haveWallet: true });
    await fixture.whenStable();
    httpMock.expectOne(ehAnalise(inicioDoMes)).flush(atual);
    httpMock.expectOne(ehAnalise(inicioDoAnterior)).flush(anterior);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      imports: [CategoriasComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriasComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('sem carteira confirmada, não busca a análise', async () => {
    httpMock.expectOne(`${API}/check`).flush({ haveWallet: false });
    await fixture.whenStable();

    httpMock.expectNone((req) => req.url === URL_ANALISE);
  });

  it('abre nas retiradas do mês, da maior categoria para a menor, comparando com o mês anterior', async () => {
    await abrir();
    httpMock.expectOne(ehHistorico).flush(pagina([]));

    const nomes = Array.from(fixture.nativeElement.querySelectorAll('.linha__nome')).map((el) => (el as HTMLElement).textContent?.trim());
    expect(nomes).toEqual(['Mercado', 'Investimentos', 'Lazer']);
    expect(component.resumo()).toMatchObject({ total: 600, totalAnterior: 400, temBase: true });
    expect(fixture.nativeElement.querySelector('.resumo .variacao').textContent).toContain('+50%');
    // Mercado subiu R$ 100: é o destaque do mês
    expect(component.destaque()?.categoria.name).toBe('Mercado');
  });

  it('o detalhe mostra a maior categoria e busca as movimentações dela no mês, só do tipo da tela', async () => {
    await abrir();

    const req = httpMock.expectOne(ehHistorico);
    expect(req.request.params.get('movementCategory')).toBe(String(MERCADO.movementCategoryId));
    expect(req.request.params.get('initialDate')).toBe(inicioDoMes);
    req.flush(pagina([mov(1, MERCADO, 'RETIRADA')]));
    fixture.detectChanges();

    expect(component.exibida()?.categoria.name).toBe('Mercado');
    expect(fixture.nativeElement.querySelectorAll('.detalhe li.item').length).toBe(1);

    // Investimentos vale para os dois tipos: o detalhe das retiradas ignora os depósitos dela
    component.escolherCategoria(component.ranking()[1]);
    await fixture.whenStable();
    httpMock.expectOne(ehHistorico).flush(pagina([mov(2, INVESTIMENTOS, 'ENTRADA'), mov(3, INVESTIMENTOS, 'RETIRADA')]));
    expect(component.movimentacoesDetalhe().map((m) => m.movementId)).toEqual([3]);
    expect(component.linkHistorico()).toEqual({ categoria: INVESTIMENTOS.movementCategoryId, mes: inicioDoMes.slice(0, 7) });
  });

  it('trocar para depósitos lê a mesma análise, sem buscar de novo', async () => {
    await abrir();
    httpMock.expectOne(ehHistorico).flush(pagina([]));

    component.escolherTipo('ENTRADA');
    await fixture.whenStable();
    fixture.detectChanges();

    httpMock.expectNone((req) => req.url === URL_ANALISE);
    expect(component.ranking().map((l) => l.categoria.name)).toEqual(['Salário']);
    httpMock.expectOne(ehHistorico).flush(pagina([]));
  });

  it('voltar um mês busca a análise daquele mês e do anterior a ele', async () => {
    await abrir();
    httpMock.expectOne(ehHistorico).flush(pagina([]));
    const doisAntes = formatarDataIso(new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1));

    component.mudarMes(-1);
    await fixture.whenStable();

    httpMock.expectOne(ehAnalise(inicioDoAnterior)).flush(MES_PASSADO);
    httpMock.expectOne(ehAnalise(doisAntes)).flush(analise(0, 0));
    await fixture.whenStable();
    // A busca do detalhe do mês anterior foi cancelada ao trocar de mês: responde só as que seguem abertas
    httpMock.match(ehHistorico).filter((req) => !req.cancelled).forEach((req) => req.flush(pagina([])));
    expect(component.resumo().temBase).toBe(false);
    expect(component.podeAvancar()).toBe(true);
  });

  it('mês sem retiradas mostra o aviso em vez do ranking', async () => {
    await abrir(analise(500, 0, [fatia(SALARIO, 'ENTRADA', 500, 100)]), analise(0, 0));

    expect(fixture.nativeElement.querySelector('.linhas')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma retirada');
  });
});
