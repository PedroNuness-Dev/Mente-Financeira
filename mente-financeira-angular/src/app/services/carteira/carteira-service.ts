import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, of, throwError } from 'rxjs';
import { API_URL } from '../../api';
import { CarteiraCheck, CarteiraRequest, CarteiraResponse, DepositoRequest, RetiradaRequest, SaldoResponse } from '../../interfaces/carteira/Carteira';

@Injectable({
  providedIn: 'root',
})
export class CarteiraService {
  private readonly http = inject(HttpClient);

  /**
   * Cria a carteira com o saldo inicial (em reais). Acima de zero, o backend registra um depósito
   * na categoria informada; com saldo zero a categoria pode ficar de fora.
   */
  criarCarteira(saldoInicial: number, categoriaId?: number) {
    const corpo: CarteiraRequest = { initialBalance: saldoInicial };
    if (categoriaId !== undefined) corpo.initialMovementCategoryId = categoriaId;
    return this.http.post<CarteiraResponse>(`${API_URL}/api/user/wallet`, corpo);
  }

  /** Diz se o usuário autenticado já tem carteira (GET /api/user/wallet/check). */
  verificarCarteira() {
    return this.http.get<CarteiraCheck>(`${API_URL}/api/user/wallet/check`);
  }

  /**
   * Saldo atual da carteira do usuário autenticado.
   * Sem carteira o backend responde 404; aqui isso vira balance null, para quem
   * ainda vai passar pela configuração inicial não cair numa tela de erro.
   */
  buscarSaldo(): Observable<SaldoResponse> {
    return this.http.get<SaldoResponse>(`${API_URL}/api/user/wallet/balance`).pipe(
      catchError((erro: unknown) =>
        erro instanceof HttpErrorResponse && erro.status === 404
          ? of<SaldoResponse>({ balance: null })
          : throwError(() => erro),
      ),
    );
  }

  /** Entrada de dinheiro: soma ao saldo e registra a movimentação. */
  depositar(corpo: DepositoRequest) {
    return this.http.put<CarteiraResponse>(`${API_URL}/api/user/wallet/deposit`, corpo);
  }

  /** Saída de dinheiro: subtrai do saldo e registra a movimentação. */
  retirar(corpo: RetiradaRequest) {
    return this.http.put<CarteiraResponse>(`${API_URL}/api/user/wallet/withdraw`, corpo);
  }
}
