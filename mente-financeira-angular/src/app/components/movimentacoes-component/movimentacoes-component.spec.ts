import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { MovimentacoesComponent, TAMANHO_PAGINA } from './movimentacoes-component';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { formatarDataIso } from '../../utils/formatar-data';

const API = 'http://localhost:8080/api/user/wallet';
const URL_HISTORICO = `${API}/movements`;

const mov = (id: number, tipo: TipoMovimentacao = 'RETIRADA', valor = 10): Movimentacao => ({
  movementId: id,
  movedAmount: valor,
  executionDate: '2026-12-03T10:00:00',
  movementType: tipo,
  movementCategory: { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' },
  description: null,
});

const pagina = (content: Movimentacao[], totalElements = content.length) => ({
  content,
  page: { size: TAMANHO_PAGINA, number: 0, totalElements, totalPages: 1 },
});

describe('MovimentacoesComponent', () => {
  let component: MovimentacoesComponent;
  let fixture: ComponentFixture<MovimentacoesComponent>;
  let httpMock: HttpTestingController;

  const hoje = new Date();
  const inicioDoMes = formatarDataIso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const ehHistorico = (req: HttpRequest<unknown>) => req.url === URL_HISTORICO;

  /** Responde a verificação da carteira e tudo que a tela busca ao abrir. */
  async function abrirComCarteira(itens: Movimentacao[] = [mov(1), mov(2, 'ENTRADA')], total = itens.length) {
    httpMock.expectOne(`${API}/check`).flush({ haveWallet: true });
    await fixture.whenStable();
    httpMock.expectOne(ehHistorico).flush(pagina(itens, total));
    httpMock.expectOne(`${URL_HISTORICO}/analysis?initialDate=${inicioDoMes}&finalDate=${formatarDataIso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0))}`)
      .flush({ totalAmount: 0, income: 500, withdrawal: 200, categoryBreakdown: [] });
    httpMock.expectOne(`${API}/balance`).flush({ balance: 300 });
    httpMock.match((req) => req.url.endsWith('/api/movements/categories')).forEach((req) => req.flush([]));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      imports: [MovimentacoesComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MovimentacoesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('sem carteira confirmada, não busca o histórico', async () => {
    httpMock.expectOne(`${API}/check`).flush({ haveWallet: false });
    await fixture.whenStable();

    httpMock.expectNone(ehHistorico);
    expect(fixture.nativeElement.querySelector('.acoes')).toBeNull();
  });

  it('abre no mês atual, com o resumo do mês e as movimentações agrupadas por dia', async () => {
    await abrirComCarteira();

    expect(component.entradas()).toBe(500);
    expect(component.resultado()).toBe(300);
    expect(component.saldo()).toBe(300);
    const linhas = fixture.nativeElement.querySelectorAll('li.item');
    expect(linhas.length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.excluir').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('2 movimentações');
    expect(component.podeAvancar()).toBe(false);
  });

  it('busca a primeira página do mês atual, da mais nova para a mais antiga', async () => {
    httpMock.expectOne(`${API}/check`).flush({ haveWallet: true });
    await fixture.whenStable();

    const req = httpMock.expectOne(ehHistorico);
    expect(req.request.params.get('initialDate')).toBe(inicioDoMes);
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe(String(TAMANHO_PAGINA));
    req.flush(pagina([]));
    httpMock.match(() => true).forEach((r) => r.flush(r.request.url.endsWith('balance') ? { balance: 0 } : []));
  });

  it('filtra por tipo e, ao escolher uma categoria, troca o tipo pela categoria (um filtro por vez)', async () => {
    await abrirComCarteira();

    component.escolherTipo('RETIRADA');
    await fixture.whenStable();
    let req = httpMock.expectOne(ehHistorico);
    expect(req.request.params.get('movementType')).toBe('RETIRADA');
    req.flush(pagina([mov(1)]));

    component.categorias.set({ deposito: [], retirada: [{ movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' }], ambos: [] });
    component.escolherCategoria({ movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' });
    await fixture.whenStable();
    req = httpMock.expectOne(ehHistorico);
    expect(req.request.params.get('movementCategory')).toBe('5');
    expect(req.request.params.has('movementType')).toBe(false);
    expect(component.tipo()).toBeNull();
    // O seletor de tipo mostra o tipo da categoria (Mercado é de retirada)
    expect(component.tipoExibido()).toBe('RETIRADA');
    req.flush(pagina([mov(1)]));

    component.escolherTipo('ENTRADA');
    expect(component.categoriaId()).toBeNull();
    await fixture.whenStable();
    httpMock.expectOne(ehHistorico).flush(pagina([]));
  });

  it('volta um mês e busca o histórico e o resumo daquele mês', async () => {
    await abrirComCarteira();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);

    component.mudarMes(-1);
    await fixture.whenStable();

    const lista = httpMock.expectOne(ehHistorico);
    expect(lista.request.params.get('initialDate')).toBe(formatarDataIso(anterior));
    lista.flush(pagina([]));
    const resumo = httpMock.expectOne((req) => req.url.endsWith('/analysis'));
    expect(resumo.request.params.get('initialDate')).toBe(formatarDataIso(anterior));
    resumo.flush({ totalAmount: 0, income: 0, withdrawal: 0, categoryBreakdown: [] });
    expect(component.podeAvancar()).toBe(true);
    expect(component.ehMesAtual()).toBe(false);
  });

  it('"Carregar mais" busca a página seguinte e junta na lista', async () => {
    await abrirComCarteira([mov(1), mov(2)], 3);
    expect(component.temMais()).toBe(true);

    component.carregarMais();
    const req = httpMock.expectOne(ehHistorico);
    expect(req.request.params.get('page')).toBe('1');
    req.flush(pagina([mov(3)], 3));

    expect(component.itens().map((m) => m.movementId)).toEqual([1, 2, 3]);
    expect(component.temMais()).toBe(false);
  });

  it('depois de excluir, tira a linha, ajusta o saldo e atualiza lista, resumo e saldo', async () => {
    await abrirComCarteira([mov(1, 'RETIRADA', 40), mov(2)], 2);

    component.aoExcluir(mov(1, 'RETIRADA', 40));

    expect(component.itens().map((m) => m.movementId)).toEqual([2]);
    expect(component.total()).toBe(1);
    expect(component.saldo()).toBe(340); // a retirada excluída volta para o saldo
    expect(component.aviso()?.texto).toContain('voltaram para o seu saldo');

    httpMock.expectOne(ehHistorico).flush(pagina([mov(2)], 1));
    httpMock.expectOne((req) => req.url.endsWith('/analysis')).flush({ totalAmount: 0, income: 500, withdrawal: 160, categoryBreakdown: [] });
    httpMock.expectOne(`${API}/balance`).flush({ balance: 340 });
  });
});

describe('MovimentacoesComponent vindo de outra aba (?categoria&mes)', () => {
  it('abre no mês e na categoria da URL', async () => {
    const hoje = new Date();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const mes = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}`;

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ categoria: '5', mes }) } } },
      ],
      imports: [MovimentacoesComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovimentacoesComponent);
    const httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${API}/check`).flush({ haveWallet: true });
    await fixture.whenStable();

    const req = httpMock.expectOne((r) => r.url === URL_HISTORICO);
    expect(req.request.params.get('initialDate')).toBe(formatarDataIso(anterior));
    expect(req.request.params.get('movementCategory')).toBe('5');
    expect(fixture.componentInstance.ehMesAtual()).toBe(false);
    req.flush(pagina([]));
    httpMock.match(() => true).forEach((r) => r.flush(r.request.url.endsWith('balance') ? { balance: 0 } : []));
  });
});
