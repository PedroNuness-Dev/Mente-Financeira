import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CartaoPerfilComponent, iniciaisDe } from './cartao-perfil-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { UsuarioResponse } from '../../interfaces/usuario/UsuarioResponse';

const usuario: UsuarioResponse = {
  id: 1,
  name: 'Pedro Nunes',
  email: 'pedro@exemplo.test',
  creationDate: '2026-10-05T10:00:00',
  updateDate: '2026-10-05T10:00:00',
};

describe('iniciaisDe', () => {
  it('usa até duas iniciais', () => {
    expect(iniciaisDe('pedro victor nunes')).toBe('PV');
    expect(iniciaisDe('Ana')).toBe('A');
    expect(iniciaisDe(undefined)).toBe('');
  });
});

describe('CartaoPerfilComponent', () => {
  let fixture: ComponentFixture<CartaoPerfilComponent>;
  const analisarPeriodo = vi.fn();
  const contarTodas = vi.fn();
  const buscarUltimas = vi.fn();
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function criar() {
    await TestBed.configureTestingModule({
      imports: [CartaoPerfilComponent],
      providers: [
        { provide: UsuarioService, useValue: { usuario: signal(usuario) } },
        { provide: MovimentacaoService, useValue: { analisarPeriodo, contarTodas, buscarUltimas } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CartaoPerfilComponent);
    await fixture.whenStable();
  }

  beforeEach(() => {
    analisarPeriodo.mockReset();
    contarTodas.mockReset();
    buscarUltimas.mockReset();
  });

  it('mostra membro desde, o total movimentado, entradas, saídas e o nível pelo hábito', async () => {
    analisarPeriodo.mockReturnValue(of({ income: 3000, withdrawal: 1250.5, totalAmount: 4250.5, categoryBreakdown: [] }));
    contarTodas.mockReturnValue(of(60));
    buscarUltimas.mockReturnValue(
      of([{ executionDate: '2026-12-01T10:00:00' }, { executionDate: '2026-11-10T10:00:00' }]),
    );

    await criar();

    expect(texto()).toContain('Membro desde 05 de outubro de 2026');
    expect(texto()).toContain('4.250,50');
    expect(texto()).toContain('3.000,00');
    expect(texto()).toContain('1.250,50');
    // 60 registros em 2 meses = Estrategista
    expect(texto()).toContain('Estrategista');
    expect(texto()).toContain('Nível 3 de 4');
    expect(texto()).toContain('Faltam 140 registros e 4 meses com registro');
    // Analisa do cadastro até hoje e olha só o necessário para contar os meses
    expect(analisarPeriodo.mock.calls[0][0]).toEqual(new Date(2026, 9, 5, 10));
    expect(buscarUltimas).toHaveBeenCalledWith(60);
  });

  it('conta nova ou sem carteira: números zerados e nível Curioso, sem quebrar', async () => {
    analisarPeriodo.mockReturnValue(throwError(() => new Error('404')));
    contarTodas.mockReturnValue(throwError(() => new Error('404')));

    await criar();

    expect(texto()).toContain('Curioso');
    expect(texto()).toContain('Faltam 10 registros e 1 mês com registro');
    expect(buscarUltimas).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.numeros__valor').textContent).toContain('0,00');
  });

  it('sem saídas, a barra de divisão mostra só as entradas', async () => {
    analisarPeriodo.mockReturnValue(of({ income: 1000, withdrawal: 0, totalAmount: 1000, categoryBreakdown: [] }));
    contarTodas.mockReturnValue(of(1));
    buscarUltimas.mockReturnValue(of([{ executionDate: '2026-12-01T10:00:00' }]));

    await criar();

    expect(fixture.nativeElement.querySelector('.divisao__entrada').hidden).toBe(false);
    expect(fixture.nativeElement.querySelector('.divisao__saida').hidden).toBe(true);
  });

  it('marca na trilha os níveis já alcançados e o atual', async () => {
    analisarPeriodo.mockReturnValue(of({ income: 100, withdrawal: 0, totalAmount: 100, categoryBreakdown: [] }));
    contarTodas.mockReturnValue(of(12));
    buscarUltimas.mockReturnValue(of([{ executionDate: '2026-12-01T10:00:00' }]));

    await criar();

    const passos: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.trilha__passo'));
    expect(passos.map((p) => p.classList.contains('trilha__passo--feito'))).toEqual([true, true, false, false]);
    expect(passos[1].getAttribute('aria-current')).toBe('step');
  });
});
