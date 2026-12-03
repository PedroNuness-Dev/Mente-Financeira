import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { ExcluirMovimentacaoComponent } from './excluir-movimentacao-component';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';

const URL_EXCLUIR = (id: number) => `http://localhost:8080/api/user/wallet/rollback/movement/${id}`;

const mov = (tipo: TipoMovimentacao, valor: number): Movimentacao => ({
  movementId: 7,
  movedAmount: valor,
  executionDate: '2026-12-03T10:00:00',
  movementType: tipo,
  movementCategory: { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' },
  description: 'compras',
});

describe('ExcluirMovimentacaoComponent', () => {
  let fixture: ComponentFixture<ExcluirMovimentacaoComponent>;
  let component: ExcluirMovimentacaoComponent;
  let httpMock: HttpTestingController;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function criar(movimentacao: Movimentacao, saldo: number | null) {
    fixture = TestBed.createComponent(ExcluirMovimentacaoComponent);
    fixture.componentRef.setInput('movimentacao', movimentacao);
    fixture.componentRef.setInput('saldoAtual', saldo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ExcluirMovimentacaoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  it('avisa que excluir um depósito tira o valor do saldo e mostra o saldo depois', async () => {
    await criar(mov('ENTRADA', 100), 250);

    expect(texto()).toContain('Excluir este depósito?');
    expect(texto()).toContain('serão retirados do seu saldo');
    expect(fixture.nativeElement.querySelector('.saldo__lado--depois strong').textContent).toContain('150,00');
  });

  it('avisa que excluir uma retirada estorna o valor para o saldo', async () => {
    await criar(mov('RETIRADA', 40), 10);

    expect(texto()).toContain('Excluir esta retirada?');
    expect(texto()).toContain('estornados');
    expect(fixture.nativeElement.querySelector('.saldo__lado--depois strong').textContent).toContain('50,00');
  });

  it('alerta quando a exclusão deixa o saldo negativo', async () => {
    await criar(mov('ENTRADA', 80), 50);

    expect(component.saldoNegativo()).toBe(true);
    expect(texto()).toContain('Seu saldo vai ficar negativo.');
  });

  it('sem saldo conhecido, explica só a direção', async () => {
    await criar(mov('RETIRADA', 40), null);

    expect(fixture.nativeElement.querySelector('.saldo')).toBeNull();
    expect(texto()).toContain('o valor volta para o seu saldo');
  });

  it('confirma pelo endpoint de estorno e avisa a tela depois da animação de saída', async () => {
    await criar(mov('RETIRADA', 40), 10);
    vi.useFakeTimers();
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);

    component.confirmar();
    const req = httpMock.expectOne(URL_EXCLUIR(7));
    expect(req.request.method).toBe('PUT');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(concluido).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(concluido).toHaveBeenCalledWith(expect.objectContaining({ movementId: 7 }));
  });

  it('mostra a mensagem de erro e continua aberto quando a movimentação não existe mais', async () => {
    await criar(mov('ENTRADA', 100), 250);
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);

    component.confirmar();
    httpMock.expectOne(URL_EXCLUIR(7)).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(component.enviando()).toBe(false);
    expect(texto()).toContain('Ela pode já ter sido excluída');
    expect(concluido).not.toHaveBeenCalled();
  });

  it('não deixa fechar no meio da exclusão', async () => {
    await criar(mov('ENTRADA', 100), 250);
    const fechado = vi.fn();
    component.fechado.subscribe(fechado);

    component.confirmar();
    component.fechar();

    expect(component.fechando()).toBe(false);
    httpMock.expectOne(URL_EXCLUIR(7)).flush(null, { status: 500, statusText: 'Erro' });
  });
});
