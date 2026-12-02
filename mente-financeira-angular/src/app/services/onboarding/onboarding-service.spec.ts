import { TestBed } from '@angular/core/testing';

import { OnboardingService } from './onboarding-service';

describe('OnboardingService', () => {
  let service: OnboardingService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(OnboardingService);
  });

  afterEach(() => localStorage.clear());

  it('abre sozinho só na primeira vez de cada conta', () => {
    expect(service.abrirNaPrimeiraVez(7)).toBe(true);
    expect(service.aberto()).toBe(true);

    service.fechar();

    expect(service.abrirNaPrimeiraVez(7)).toBe(false);
    expect(service.aberto()).toBe(false);
  });

  it('a lembrança é por conta: outro usuário ainda vê a primeira vez', () => {
    service.abrirNaPrimeiraVez(7);
    service.fechar();

    expect(service.abrirNaPrimeiraVez(8)).toBe(true);
  });

  it('depois da primeira vez, ainda abre quando o usuário pede', () => {
    service.abrirNaPrimeiraVez(7);
    service.fechar();

    service.abrir();

    expect(service.aberto()).toBe(true);
  });
});
