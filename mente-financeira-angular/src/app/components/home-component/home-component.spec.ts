import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { HomeComponent } from './home-component';
import { AnaliseMensal } from '../../interfaces/movimentacao/AnaliseMensal';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { OnboardingService } from '../../services/onboarding/onboarding-service';

const API = 'http://localhost:8080/api/user/wallet/movements';
const URL_CHECK = 'http://localhost:8080/api/user/wallet/check';
const URL_SALDO = 'http://localhost:8080/api/user/wallet/balance';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;
  let httpMock: HttpTestingController;
  const hoje = new Date();
  const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  /** GET /analysis do mês inteiro de `ref`: do dia 1 ao último dia. */
  const analiseDoMes = (ref: Date) => (req: HttpRequest<unknown>) =>
    req.url === `${API}/analysis` &&
    req.params.get('initialDate') === iso(new Date(ref.getFullYear(), ref.getMonth(), 1)) &&
    req.params.get('finalDate') === iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0));
  const urlAnalise = analiseDoMes(hoje);
  const urlAnterior = analiseDoMes(anterior);
  /** Últimas movimentações: sem filtro de datas. */
  const urlUltimas = (req: HttpRequest<unknown>) => req.url === API && !req.params.has('initialDate');
  /** Destaques: movimentações do mês ordenadas por valor. */
  const urlDestaques = (req: HttpRequest<unknown>) => req.url === API && req.params.get('sort') === 'movedAmount,desc';

  const analise = (parcial: Partial<AnaliseMensal>): AnaliseMensal => ({
    totalAmount: 0,
    income: 0,
    withdrawal: 0,
    categoryBreakdown: [],
    ...parcial,
  });

  /** Perfil carregado (o layout faz isso no app): a lembrança do onboarding é por usuário. */
  const definirUsuario = () =>
    (TestBed.inject(UsuarioService) as unknown as { usuarioAtual: { set(v: unknown): void } }).usuarioAtual.set({
      id: 1,
      name: 'Pedro Teste',
      email: 'pedro@exemplo.test',
      creationDate: '',
      updateDate: '',
    });

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    definirUsuario();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    // O mês anterior é buscado sempre que há carteira; responde vazio onde o teste não liga para ele
    httpMock.match(urlAnterior).forEach((req) => req.flush(analise({})));
    httpMock.match(urlDestaques).forEach((req) => req.flush({ content: [] }));
    httpMock.verify();
  });

  /** Responde as duas consultas da carteira feitas junto com a análise: se ela existe e o saldo atual. */
  const responderCarteira = (haveWallet: boolean, balance: number | null) => {
    httpMock.expectOne(URL_CHECK).flush({ haveWallet });
    httpMock.expectOne(URL_SALDO).flush({ balance });
  };

  it('busca o resumo do mês atual e calcula o resultado (entradas − saídas)', async () => {
    expect(component.estado()).toBe('carregando');

    responderCarteira(true, 5800);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 3000, withdrawal: 1200 }));
    httpMock.expectOne((req) => req.url === API && req.params.get('size') === '5').flush({ content: [] });
    await fixture.whenStable();

    expect(component.temCarteira()).toBe(true);
    expect(component.saldo()).toBe(5800);
    expect(component.resultado()).toBe(1800);
    expect(component.situacao().rotulo).toBe('Positivo');
    expect(component.percentualGasto()).toBe(40);
  });

  it('mostra as últimas movimentações com a categoria, o tipo por extenso e a data', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    httpMock.expectOne(urlUltimas).flush({
      content: [
        {
          movementId: 7,
          movedAmount: 50,
          executionDate: '2026-11-14T13:20:05.123456',
          movementType: 'RETIRADA',
          movementCategory: { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' },
          description: 'feira',
        },
        {
          movementId: 8,
          movedAmount: 900,
          executionDate: '2026-11-10T08:00:00',
          movementType: 'ENTRADA',
          movementCategory: { movementCategoryId: 1, name: 'Salário', movementType: 'ENTRADA' },
          description: null,
        },
      ],
    });
    httpMock.expectOne(urlAnterior).flush(analise({}));
    httpMock.expectOne(urlDestaques).flush({ content: [] });
    await fixture.whenStable();
    fixture.detectChanges();

    const linhas: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('li.item'));
    expect(linhas.length).toBe(2);
    expect(linhas[0].querySelector('.titulo')?.textContent).toBe('Mercado');
    expect(linhas[0].querySelector('.tipo')?.textContent).toBe('Retirada');
    expect(linhas[0].textContent).toContain('14/11');
    expect(linhas[0].querySelector('.descricao')?.textContent).toBe('feira');
    expect(linhas[1].classList).toContain('item--entrada');
    expect(linhas[1].querySelector('.tipo')?.textContent).toBe('Depósito');
    expect(linhas[1].querySelector('.descricao--vazia')?.textContent).toBe('Sem descrição');
    // Sem botão de excluir na visão geral
    expect(fixture.nativeElement.querySelector('.excluir')).toBeNull();
  });

  it('ordena as saídas por categoria, da maior para a menor, ignorando entradas', async () => {
    responderCarteira(true, 700);
    httpMock.expectOne(urlAnalise).flush(
      analise({
        income: 1000,
        withdrawal: 300,
        categoryBreakdown: [
          { movementCategory: { movementCategoryId: 11, name: 'Lazer', movementType: 'RETIRADA' }, movementType: 'RETIRADA', totalAmount: 100, percentage: 33.33 },
          { movementCategory: { movementCategoryId: 1, name: 'Salário', movementType: 'ENTRADA' }, movementType: 'ENTRADA', totalAmount: 1000, percentage: 100 },
          { movementCategory: { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' }, movementType: 'RETIRADA', totalAmount: 200, percentage: 66.67 },
        ],
      }),
    );
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    await fixture.whenStable();

    expect(component.gastosPorCategoria().map((c) => c.nome)).toEqual(['Mercado', 'Lazer']);
    expect(component.gastosPorCategoria()[0].percentual).toBe(67);
  });

  it('sem entradas no mês, não calcula percentual gasto', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ withdrawal: 50 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    await fixture.whenStable();

    expect(component.percentualGasto()).toBeNull();
    expect(component.situacao().rotulo).toBe('Negativo');
  });

  it('sem carteira, não busca movimentações e abre a configuração inicial', async () => {
    responderCarteira(false, null);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    await fixture.whenStable();

    httpMock.expectNone((req) => req.url === API);
    expect(component.temCarteira()).toBe(false);
    expect(component.mostrarOnboarding()).toBe(true);
  });

  it('sem carteira o backend responde 404 no saldo, e mesmo assim a configuração inicial abre', async () => {
    httpMock.expectOne(URL_CHECK).flush({ haveWallet: false });
    httpMock.expectOne(URL_SALDO).flush(null, { status: 404, statusText: 'Not Found' });
    httpMock.expectOne(urlAnalise).flush(analise({}));
    await fixture.whenStable();

    expect(component.estado()).toBe('pronto');
    expect(component.saldoCarteira()).toBeNull();
    expect(component.mostrarOnboarding()).toBe(true);
  });

  it('ao voltar para a visão geral (home recriada), a configuração não abre sozinha de novo', async () => {
    responderCarteira(false, null);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    await fixture.whenStable();
    expect(component.mostrarOnboarding()).toBe(true);

    // O usuário fecha o modal e navega para outra aba: a home é destruída
    TestBed.inject(OnboardingService).fechar();
    fixture.destroy();

    // Volta para a visão geral: uma home nova carrega tudo de novo
    const novaHome = TestBed.createComponent(HomeComponent);
    novaHome.detectChanges();
    responderCarteira(false, null);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    await novaHome.whenStable();

    expect(novaHome.componentInstance.temCarteira()).toBe(false);
    expect(novaHome.componentInstance.mostrarOnboarding()).toBe(false);
  });

  it('depois de fechado, o botão "Configurar carteira" abre o modal de novo', async () => {
    responderCarteira(false, null);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    await fixture.whenStable();
    component.fecharOnboarding();
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.convite__acao')!.click();

    expect(component.mostrarOnboarding()).toBe(true);
  });

  it('se as últimas movimentações falharem, o resto do painel continua de pé', async () => {
    responderCarteira(true, 10);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    httpMock.expectOne(urlUltimas).flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(component.estado()).toBe('pronto');
    expect(component.ultimas()).toBeNull();
  });

  it('mostra o estado de erro quando o resumo falha', async () => {
    responderCarteira(true, 0);
    httpMock.expectOne(urlAnalise).flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(component.estado()).toBe('erro');
  });

  it('compara as saídas com o mês anterior', async () => {
    responderCarteira(true, 400);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 1000, withdrawal: 600 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    httpMock.expectOne(urlAnterior).flush(analise({ income: 1000, withdrawal: 400 }));
    await fixture.whenStable();

    expect(component.comparativo().saidas).toBe(50);
  });

  it('se o mês anterior falhar, o comparativo fica sem base', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 100 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    httpMock.expectOne(urlAnterior).flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(component.analiseAnterior()).toBeNull();
    expect(component.comparativo().saidas).toBeNull();
    expect(component.mostrarComparativo()).toBe(false);
    expect(component.estado()).toBe('pronto');
  });

  it('esconde o comparativo quando o mês anterior não teve movimentação', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 100 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    httpMock.expectOne(urlAnterior).flush(analise({}));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.mostrarComparativo()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).querySelector('#titulo-comparativo')).toBeNull();
  });

  it('mostra o comparativo quando o mês anterior teve movimentação', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 100 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    httpMock.expectOne(urlAnterior).flush(analise({ income: 80 }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#titulo-comparativo')).not.toBeNull();
  });

  it('mês sem entradas nem saídas mostra um convite só, sem os cards de análise', async () => {
    responderCarteira(true, 50);
    httpMock.expectOne(urlAnalise).flush(analise({}));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(component.mesVazio()).toBe(true);
    expect(el.querySelector('#titulo-mes-vazio')).not.toBeNull();
    expect(el.querySelector('#titulo-uso')).toBeNull();
    expect(el.querySelector('#titulo-categorias')).toBeNull();
  });

  it('monta os destaques do mês com a maior entrada, a maior saída e o total', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 300, withdrawal: 120 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    const categoria = { movementCategoryId: 1, name: 'Salário', movementType: null };
    const mov = (movementId: number, movementType: 'ENTRADA' | 'RETIRADA', movedAmount: number) => ({
      movementId, movementType, movedAmount, executionDate: '2026-12-01T10:00:00', movementCategory: categoria, description: 'x',
    });
    httpMock.expectOne(urlDestaques).flush({
      content: [mov(1, 'ENTRADA', 300), mov(2, 'RETIRADA', 90), mov(3, 'RETIRADA', 30)],
      page: { size: 50, number: 0, totalElements: 3, totalPages: 1 },
    });
    await fixture.whenStable();

    expect(component.destaques()?.quantidade).toBe(3);
    expect(component.destaques()?.maiorEntrada?.movementId).toBe(1);
    expect(component.destaques()?.maiorSaida?.movementId).toBe(2);
  });
  it('a barra flutuante de ações só fica ativa quando os botões do topo saem da tela', async () => {
    responderCarteira(true, 100);
    httpMock.expectOne(urlAnalise).flush(analise({ income: 100 }));
    httpMock.expectOne(urlUltimas).flush({ content: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    const barra = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.acoes-flutuantes')!;

    // Botões do topo visíveis: a barra fica escondida e fora do foco do teclado
    expect(barra().classList).not.toContain('acoes-flutuantes--visivel');
    expect(barra().inert).toBe(true);

    component.acoesVisiveis.set(false);
    fixture.detectChanges();

    expect(barra().classList).toContain('acoes-flutuantes--visivel');
    expect(barra().inert).toBe(false);

    barra().querySelector<HTMLButtonElement>('.acoes-flutuantes__botao--retirar')!.click();
    expect(component.tipoMovimentacao()).toBe('RETIRADA');
  });
});
