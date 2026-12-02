import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ERRO_SEM_CATEGORIA, OnboardingComponent, TEMPO_COMEMORACAO_MS, TEMPO_FECHAR_MS } from './onboarding-component';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { CarteiraResponse } from '../../interfaces/carteira/Carteira';

const URL_CARTEIRA = 'http://localhost:8080/api/user/wallet';
const URL_CATEGORIAS = 'http://localhost:8080/api/movements/categories';

/** WalletResponse do backend: id, saldo e as datas da carteira. */
const carteira = (balance: number): CarteiraResponse => ({
  id: 1,
  balance,
  creationDate: '2026-12-01T10:00:00',
  updateDate: '2026-12-01T10:00:00',
});
const CARTEIRA_ZERADA = carteira(0);

const CATEGORIAS_ENTRADA: Categoria[] = [
  { movementCategoryId: 16, name: 'Presentes', movementType: null },
  { movementCategoryId: 1, name: 'Salário', movementType: 'ENTRADA' },
  { movementCategoryId: 3, name: 'Depósito', movementType: 'ENTRADA' },
];

describe('OnboardingComponent', () => {
  let component: OnboardingComponent;
  let fixture: ComponentFixture<OnboardingComponent>;
  let httpMock: HttpTestingController;

  const digitar = (texto: string) => {
    const campo = document.createElement('input');
    campo.value = texto;
    component.aoDigitarSaldo({ target: campo } as unknown as Event);
    return campo;
  };

  /** Responde a lista de categorias de entrada (o depósito inicial precisa do id de uma delas). */
  const responderCategorias = (lista: Categoria[] = CATEGORIAS_ENTRADA) =>
    httpMock
      .expectOne((req) => req.url === URL_CATEGORIAS && req.params.get('type') === 'ENTRADA')
      .flush(lista);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnboardingComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(OnboardingComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('navega entre os passos', () => {
    expect(component.passoAtual()).toBe(0);
    component.avancar();
    component.avancar();
    expect(component.ultimoPasso()).toBe(true);
    component.avancar();
    expect(component.passoAtual()).toBe(2);
    expect(component.direcao()).toBe('frente');
    component.voltar();
    expect(component.passoAtual()).toBe(1);
    expect(component.direcao()).toBe('tras');
  });

  it('o campo de saldo aceita só números e já mostra o valor formatado', () => {
    const campo = digitar('ab12x3,4-5');

    expect(component.centavos()).toBe(12345);
    expect(campo.value).toBe('123,45');
  });

  it('começa zerado, e "Do zero" volta ao zero depois de escolher outro valor', () => {
    expect(component.comecaZerada()).toBe(true);

    component.selecionarSugestao(1000);
    expect(component.comecaZerada()).toBe(false);

    component.selecionarSugestao(0);
    expect(component.centavos()).toBe(0);
    expect(component.comecaZerada()).toBe(true);
  });

  it('com saldo zero, cria a carteira sem categoria e sem buscar a lista de categorias', async () => {
    vi.useFakeTimers();
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);
    digitar('0');

    component.salvar();

    httpMock.expectNone((req) => req.url === URL_CATEGORIAS);
    const req = httpMock.expectOne(URL_CARTEIRA);
    expect(req.request.body).toEqual({ initialBalance: 0 });
    req.flush(CARTEIRA_ZERADA);

    expect(component.comemorando()).toBe(true);
    await vi.advanceTimersByTimeAsync(TEMPO_COMEMORACAO_MS + TEMPO_FECHAR_MS);
    expect(concluido).toHaveBeenCalledWith(CARTEIRA_ZERADA);
  });

  it('a prévia explica o que acontece com cada valor', async () => {
    component.avancar();
    component.avancar();
    await fixture.whenStable();
    const destino = () => (fixture.nativeElement as HTMLElement).querySelector('#saldo-destino')!;

    expect(destino().textContent).toContain('começa zerada');

    component.selecionarSugestao(500);
    await fixture.whenStable();
    expect(destino().textContent).toContain('R$ 500,00');
    expect(destino().textContent).toContain('depósito inicial');
  });

  it('cria a carteira com o saldo em reais na categoria "Depósito" e avisa quando concluir', async () => {
    vi.useFakeTimers();
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);
    component.selecionarSugestao(1000);

    component.salvar();
    expect(component.enviando()).toBe(true);

    responderCategorias();
    const req = httpMock.expectOne(URL_CARTEIRA);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ initialBalance: 1000, initialMovementCategoryId: 3 });
    req.flush(carteira(1000));

    expect(component.comemorando()).toBe(true);
    await vi.advanceTimersByTimeAsync(TEMPO_COMEMORACAO_MS);
    expect(concluido).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(TEMPO_FECHAR_MS);
    expect(concluido).toHaveBeenCalled();
  });

  it('mostra a mensagem certa se a carteira já existir', () => {
    digitar('5000');

    component.salvar();
    responderCategorias();
    httpMock.expectOne(URL_CARTEIRA).flush(null, { status: 409, statusText: 'Conflict' });

    expect(component.enviando()).toBe(false);
    expect(component.erro()).toContain('já foi configurada');
  });

  it('não fecha no meio do envio', () => {
    const fechado = vi.fn();
    component.fechado.subscribe(fechado);
    component.selecionarSugestao(500);
    component.salvar();

    component.fechar();

    expect(component.fechando()).toBe(false);
    responderCategorias();
    httpMock.expectOne(URL_CARTEIRA).flush(carteira(500));
  });

  it('sem "Depósito", usa a primeira categoria só de entrada', () => {
    component.selecionarSugestao(500);
    component.salvar();

    responderCategorias([CATEGORIAS_ENTRADA[0], CATEGORIAS_ENTRADA[1]]);
    expect(httpMock.expectOne(URL_CARTEIRA).request.body.initialMovementCategoryId).toBe(1);
  });

  it('não cria a carteira se não houver categoria de entrada', () => {
    component.selecionarSugestao(500);
    component.salvar();

    responderCategorias([]);
    httpMock.expectNone(URL_CARTEIRA);
    expect(component.enviando()).toBe(false);
    expect(component.erro()).toBe(ERRO_SEM_CATEGORIA);
  });
});
