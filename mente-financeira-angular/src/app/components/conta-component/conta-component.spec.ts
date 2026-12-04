import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import { of } from 'rxjs';
import { ContaComponent } from './conta-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { AuthService } from '../../services/auth/auth-service';
import { Tema, ThemeService } from '../../services/theme/theme-service';
import { UsuarioResponse } from '../../interfaces/usuario/UsuarioResponse';
import { OnboardingService } from '../../services/onboarding/onboarding-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';

describe('ContaComponent', () => {
  let fixture: ComponentFixture<ContaComponent>;
  const tema = signal<Tema>('claro');
  const alternar = vi.fn();
  const logout = vi.fn();
  const navigate = vi.fn();
  const usuario: UsuarioResponse = {
    id: 1,
    name: 'Pedro Nunes',
    email: 'pedro@exemplo.test',
    creationDate: '2026-12-01T10:00:00',
    updateDate: '2026-12-01T10:00:00',
  };

  beforeEach(async () => {
    tema.set('claro');
    alternar.mockReset();
    logout.mockReset();
    navigate.mockReset();

    await TestBed.configureTestingModule({
      imports: [ContaComponent],
      providers: [
        { provide: UsuarioService, useValue: { usuario: signal(usuario) } },
        { provide: ThemeService, useValue: { tema, alternar } },
        { provide: AuthService, useValue: { logout } },
        { provide: Router, useValue: { navigate } },
        {
          provide: MovimentacaoService,
          useValue: {
            buscarResumo: () =>
              of({
                totalIncome: 0,
                totalWithdrawal: 0,
                movementCountTotal: 0,
                movementCountWithdrawal: 0,
                movementCountDeposit: 0,
                activeMonths: 0,
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContaComponent);
    await fixture.whenStable();
  });

  it('mostra o cartão de perfil com o nome, o e-mail e as iniciais do usuário', () => {
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Pedro Nunes');
    expect(texto).toContain('pedro@exemplo.test');
    expect(fixture.nativeElement.querySelector('app-cartao-perfil .avatar__iniciais').textContent.trim()).toBe('PN');
  });

  it('marca o tema atual e só troca ao escolher o outro', () => {
    const opcoes: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('[role="radio"]'));
    expect(opcoes.map((o) => o.getAttribute('aria-checked'))).toEqual(['true', 'false']);

    opcoes[0].click();
    expect(alternar).not.toHaveBeenCalled();

    opcoes[1].click();
    expect(alternar).toHaveBeenCalledTimes(1);
  });

  it('sair encerra a sessão e volta para o login sem deixar o app no histórico', () => {
    fixture.nativeElement.querySelector('.sair').click();

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { replaceUrl: true });
  });

  it('mostra os dados de acesso e a zona de exclusão da conta', () => {
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Dados de acesso');
    expect(texto).toContain('Excluir conta');
    expect(fixture.nativeElement.querySelector('app-excluir-conta')).toBeNull();
  });

  it('depois de trocar o e-mail, sai e leva o novo e-mail para o login', () => {
    fixture.componentInstance.aoAlterarEmail('novo@exemplo.test');

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], {
      replaceUrl: true,
      state: { email: 'novo@exemplo.test', aviso: expect.stringContaining('novo e-mail') },
    });
  });

  it('conta excluída: esquece o onboarding da conta, sai e avisa no login', () => {
    const esquecer = vi.spyOn(TestBed.inject(OnboardingService), 'esquecer');

    fixture.componentInstance.aoExcluirConta();

    expect(esquecer).toHaveBeenCalledWith(usuario);
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], {
      replaceUrl: true,
      state: { aviso: expect.stringContaining('excluída') },
    });
  });
});
