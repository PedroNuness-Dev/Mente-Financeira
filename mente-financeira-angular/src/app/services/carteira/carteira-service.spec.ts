import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CarteiraService } from './carteira-service';

const URL_CARTEIRA = 'http://localhost:8080/api/user/wallet';
const URL_SALDO = `${URL_CARTEIRA}/balance`;

describe('CarteiraService', () => {
  let service: CarteiraService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CarteiraService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('com saldo inicial zero, não manda categoria', () => {
    service.criarCarteira(0).subscribe();

    expect(httpMock.expectOne(URL_CARTEIRA).request.body).toEqual({ initialBalance: 0 });
  });

  it('com saldo inicial positivo, manda a categoria do depósito inicial', () => {
    service.criarCarteira(250.5, 3).subscribe();

    expect(httpMock.expectOne(URL_CARTEIRA).request.body).toEqual({ initialBalance: 250.5, initialMovementCategoryId: 3 });
  });

  it('o 404 do saldo (ainda sem carteira) vira balance null', () => {
    let resposta: unknown;
    service.buscarSaldo().subscribe((r) => (resposta = r));

    httpMock.expectOne(URL_SALDO).flush(null, { status: 404, statusText: 'Not Found' });

    expect(resposta).toEqual({ balance: null });
  });

  it('outros erros do saldo continuam sendo erro', () => {
    let status: number | undefined;
    service.buscarSaldo().subscribe({ error: (e) => (status = e.status) });

    httpMock.expectOne(URL_SALDO).flush(null, { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
  });
});
