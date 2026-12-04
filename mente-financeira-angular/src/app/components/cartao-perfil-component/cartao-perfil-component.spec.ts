import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CartaoPerfilComponent, contagem, iniciaisDe, jornadaDoResumo } from './cartao-perfil-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { UsuarioResponse } from '../../interfaces/usuario/UsuarioResponse';
import { ResumoMovimentacoes } from '../../interfaces/movimentacao/ResumoMovimentacoes';

const usuario: UsuarioResponse = {
  id: 1,
  name: 'Pedro Nunes',
  email: 'pedro@exemplo.test',
  creationDate: '2026-10-05T10:00:00',
  updateDate: '2026-10-05T10:00:00',
};

function resumo(parcial: Partial<ResumoMovimentacoes>): ResumoMovimentacoes {
  return {
    totalIncome: 0,
    totalWithdrawal: 0,
    movementCountTotal: 0,
    movementCountWithdrawal: 0,
    movementCountDeposit: 0,
    activeMonths: 0,
    ...parcial,
  };
}

describe('iniciaisDe', () => {
  it('usa até duas iniciais', () => {
    expect(iniciaisDe('pedro victor nunes')).toBe('PV');
    expect(iniciaisDe('Ana')).toBe('A');
    expect(iniciaisDe(undefined)).toBe('');
  });
});

describe('jornadaDoResumo e contagem', () => {
  it('traduz o resumo do backend para os números do cartão', () => {
    expect(
      jornadaDoResumo(
        resumo({ totalIncome: 1250.5, totalWithdrawal: 80, movementCountTotal: 3, movementCountDeposit: 2, movementCountWithdrawal: 1, activeMonths: 1 }),
      ),
    ).toEqual({ entradas: 1250.5, saidas: 80, registros: 3, depositos: 2, retiradas: 1, meses: 1 });
  });

  it('escreve a quantidade no singular ou plural', () => {
    expect(contagem(1, 'depósito', 'depósitos')).toBe('1 depósito');
    expect(contagem(0, 'retirada', 'retiradas')).toBe('0 retiradas');
  });
});

describe('CartaoPerfilComponent', () => {
  let fixture: ComponentFixture<CartaoPerfilComponent>;
  const buscarResumo = vi.fn();
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function criar() {
    await TestBed.configureTestingModule({
      imports: [CartaoPerfilComponent],
      providers: [
        { provide: UsuarioService, useValue: { usuario: signal(usuario) } },
        { provide: MovimentacaoService, useValue: { buscarResumo } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CartaoPerfilComponent);
    await fixture.whenStable();
  }

  beforeEach(() => buscarResumo.mockReset());

  it('mostra membro desde, o total movimentado, entradas, saídas e o nível pelo hábito', async () => {
    buscarResumo.mockReturnValue(
      of(resumo({ totalIncome: 3000, totalWithdrawal: 1250.5, movementCountTotal: 60, movementCountDeposit: 20, movementCountWithdrawal: 40, activeMonths: 2 })),
    );

    await criar();

    expect(texto()).toContain('Membro desde 05 de outubro de 2026');
    expect(texto()).toContain('4.250,50');
    expect(texto()).toContain('3.000,00');
    expect(texto()).toContain('1.250,50');
    // A contagem fica numa linha própria, abaixo do valor (não dentro do dd do valor)
    const qtds: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.numeros__qtd'));
    expect(qtds.map((q) => [q.tagName, q.textContent?.trim()])).toEqual([
      ['DD', '20 depósitos'],
      ['DD', '40 retiradas'],
    ]);
    // 60 registros em 2 meses = Estrategista
    expect(texto()).toContain('Estrategista');
    expect(texto()).toContain('Nível 3 de 4');
    expect(texto()).toContain('Faltam 140 registros e 4 meses com registro');
    // Tudo numa requisição só
    expect(buscarResumo).toHaveBeenCalledTimes(1);
  });

  it('se o resumo falhar: números zerados e nível Curioso, sem quebrar', async () => {
    buscarResumo.mockReturnValue(throwError(() => new Error('500')));

    await criar();

    expect(texto()).toContain('Curioso');
    expect(texto()).toContain('Faltam 10 registros e 1 mês com registro');
    expect(fixture.nativeElement.querySelector('.numeros__valor').textContent).toContain('0,00');
  });

  it('sem saídas, a barra de divisão mostra só as entradas', async () => {
    buscarResumo.mockReturnValue(of(resumo({ totalIncome: 1000, movementCountTotal: 1, movementCountDeposit: 1, activeMonths: 1 })));

    await criar();

    expect(fixture.nativeElement.querySelector('.divisao__entrada').hidden).toBe(false);
    expect(fixture.nativeElement.querySelector('.divisao__saida').hidden).toBe(true);
    expect(texto()).toContain('1 depósito');
  });

  it('marca na trilha os níveis já alcançados e o atual', async () => {
    buscarResumo.mockReturnValue(of(resumo({ totalIncome: 100, movementCountTotal: 12, movementCountDeposit: 12, activeMonths: 1 })));

    await criar();

    const passos: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.trilha__passo'));
    expect(passos.map((p) => p.classList.contains('trilha__passo--feito'))).toEqual([true, true, false, false]);
    expect(passos[1].getAttribute('aria-current')).toBe('step');
  });
});
