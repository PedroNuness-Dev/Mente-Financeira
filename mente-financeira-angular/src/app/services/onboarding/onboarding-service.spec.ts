import { TestBed } from '@angular/core/testing';

import { OnboardingService } from './onboarding-service';

const conta = (id: number, creationDate = '2026-12-03T10:00:00') => ({ id, creationDate });

describe('OnboardingService', () => {
  let service: OnboardingService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(OnboardingService);
  });

  afterEach(() => localStorage.clear());

  it('abre sozinho só na primeira vez de cada conta', () => {
    expect(service.abrirNaPrimeiraVez(conta(7))).toBe(true);
    expect(service.aberto()).toBe(true);

    service.fechar();

    expect(service.abrirNaPrimeiraVez(conta(7))).toBe(false);
    expect(service.aberto()).toBe(false);
  });

  it('a lembrança é por conta: outro usuário ainda vê a primeira vez', () => {
    service.abrirNaPrimeiraVez(conta(7));
    service.fechar();

    expect(service.abrirNaPrimeiraVez(conta(8))).toBe(true);
  });

  it('depois da primeira vez, ainda abre quando o usuário pede', () => {
    service.abrirNaPrimeiraVez(conta(7));
    service.fechar();

    service.abrir();

    expect(service.aberto()).toBe(true);
  });

  it('uma conta nova com o mesmo id (banco recriado) ainda vê a primeira vez', () => {
    service.abrirNaPrimeiraVez(conta(1, '2026-12-03T10:00:00'));
    service.fechar();

    expect(service.abrirNaPrimeiraVez(conta(1, '2026-12-03T17:06:37'))).toBe(true);
  });
});
