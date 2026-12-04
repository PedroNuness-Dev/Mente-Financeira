import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { ExcluirContaComponent, itensPerdidos } from './excluir-conta-component';

const API = 'http://localhost:8080';

describe('itensPerdidos', () => {
  it('usa o saldo e o número de movimentações quando conhece', () => {
    const textos = itensPerdidos({ saldo: 1200, movimentacoes: 37 }).map((i) => i.texto);
    expect(textos[1]).toContain('1.200,00');
    expect(textos[2]).toBe('As 37 movimentações que você registrou');
  });

  it('fala no singular com uma movimentação e cai no texto genérico sem números', () => {
    expect(itensPerdidos({ saldo: 0, movimentacoes: 1 })[2].texto).toBe('A 1 movimentação que você registrou');
    const genericos = itensPerdidos(null).map((i) => i.texto);
    expect(genericos[1]).toBe('Sua carteira e o saldo');
    expect(genericos[2]).toBe('Todo o histórico de depósitos e retiradas');
  });
});

describe('ExcluirContaComponent', () => {
  let fixture: ComponentFixture<ExcluirContaComponent>;
  let component: ExcluirContaComponent;
  let httpMock: HttpTestingController;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ExcluirContaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ExcluirContaComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  function responderResumo(saldo: number | null, total: number | null) {
    const saldoReq = httpMock.expectOne(`${API}/api/user/wallet/balance`);
    if (saldo === null) saldoReq.flush(null, { status: 404, statusText: 'Not Found' });
    else saldoReq.flush({ balance: saldo });
    const movReq = httpMock.expectOne((r) => r.url === `${API}/api/user/wallet/movements`);
    if (total === null) movReq.flush(null, { status: 404, statusText: 'Not Found' });
    else movReq.flush({ content: [], page: { size: 1, number: 0, totalElements: total, totalPages: total } });
    fixture.detectChanges();
  }

  it('avisa que tudo será perdido, com os números da conta', () => {
    responderResumo(350.5, 12);

    expect(texto()).toContain('Tudo será perdido');
    expect(texto()).toContain('350,50');
    expect(texto()).toContain('As 12 movimentações que você registrou');
    expect(texto()).toContain('não é possível recuperar');
  });

  it('sem carteira, mantém o aviso com o texto genérico', () => {
    responderResumo(null, null);

    expect(texto()).toContain('Sua carteira e o saldo');
    expect(texto()).toContain('Todo o histórico de depósitos e retiradas');
  });

  it('só mostra os erros depois de tentar excluir, e não chama o backend sem confirmação e senha', () => {
    responderResumo(0, 0);
    expect(texto()).not.toContain('Marque a caixa');

    component.confirmar();
    fixture.detectChanges();

    expect(texto()).toContain('Marque a caixa acima para confirmar.');
    expect(texto()).toContain('Confirme sua senha para excluir a conta.');
    httpMock.expectNone(`${API}/api/users/me`);
  });

  it('exclui com a senha e avisa a tela depois da animação de saída', () => {
    responderResumo(0, 0);
    vi.useFakeTimers();
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);

    component.form.setValue({ ciente: true, senha: 'abc12345' });
    component.confirmar();
    const req = httpMock.expectOne(`${API}/api/users/me`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ password: 'abc12345' });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(concluido).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(concluido).toHaveBeenCalled();
  });

  it('senha errada (400) aparece no campo e a conta continua', () => {
    responderResumo(0, 0);
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);

    component.form.setValue({ ciente: true, senha: 'errada123' });
    component.confirmar();
    httpMock.expectOne(`${API}/api/users/me`).flush(null, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(component.enviando()).toBe(false);
    expect(texto()).toContain('Senha incorreta. Sua conta não foi excluída.');
    expect(concluido).not.toHaveBeenCalled();
  });

  it('não deixa fechar no meio da exclusão', () => {
    responderResumo(0, 0);
    component.form.setValue({ ciente: true, senha: 'abc12345' });
    component.confirmar();
    component.fechar();

    expect(component.fechando()).toBe(false);
    httpMock.expectOne(`${API}/api/users/me`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(texto()).toContain('Nada foi apagado');
  });
});
