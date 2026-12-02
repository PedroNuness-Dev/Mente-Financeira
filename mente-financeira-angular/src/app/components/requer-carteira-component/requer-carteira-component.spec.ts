import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { RequerCarteiraComponent } from './requer-carteira-component';
import { OnboardingService } from '../../services/onboarding/onboarding-service';

const URL_CHECK = 'http://localhost:8080/api/user/wallet/check';

@Component({
  imports: [RequerCarteiraComponent],
  template: `
    <app-requer-carteira area="Movimentações" descricao="Histórico de depósitos e retiradas.">
      <ng-template><p class="conteudo-da-aba">Conteúdo</p></ng-template>
    </app-requer-carteira>
  `,
})
class AbaDeTeste {}

describe('RequerCarteiraComponent', () => {
  let fixture: ComponentFixture<AbaDeTeste>;
  let httpMock: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AbaDeTeste],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AbaDeTeste);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('sem carteira, mostra o aviso e não cria o conteúdo da aba', async () => {
    httpMock.expectOne(URL_CHECK).flush({ haveWallet: false });
    await fixture.whenStable();

    expect(el().textContent).toContain('Configure sua carteira para usar Movimentações');
    expect(el().querySelector('.conteudo-da-aba')).toBeNull();
  });

  it('com carteira, mostra o conteúdo da aba', async () => {
    httpMock.expectOne(URL_CHECK).flush({ haveWallet: true });
    await fixture.whenStable();

    expect(el().querySelector('.conteudo-da-aba')).not.toBeNull();
    expect(el().querySelector('.aviso')).toBeNull();
  });

  it('"Configurar carteira" abre o modal de configuração e leva para a visão geral', async () => {
    httpMock.expectOne(URL_CHECK).flush({ haveWallet: false });
    await fixture.whenStable();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    el().querySelector<HTMLButtonElement>('.aviso .mf-btn--primario')!.click();

    expect(TestBed.inject(OnboardingService).aberto()).toBe(true);
    expect(navegar).toHaveBeenCalledWith(['/home']);
  });

  it('se a verificação falhar, oferece tentar de novo', async () => {
    httpMock.expectOne(URL_CHECK).flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();
    expect(el().textContent).toContain('Não foi possível verificar sua carteira');

    el().querySelector<HTMLButtonElement>('.falha__acao')!.click();
    httpMock.expectOne(URL_CHECK).flush({ haveWallet: true });
    await fixture.whenStable();

    expect(el().querySelector('.conteudo-da-aba')).not.toBeNull();
  });
});
