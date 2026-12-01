import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, shareReplay, throwError } from 'rxjs';
import { API_URL } from '../../api';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';

/**
 * Categorias de movimentação (GET /api/movements/categories?type=).
 * Com tipo, o backend devolve as daquele tipo mais as que valem para os dois, já ordenadas por nome.
 * A lista quase nunca muda: fica em memória por tipo, e um erro libera uma nova tentativa.
 */
@Injectable({
  providedIn: 'root',
})
export class CategoriaService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<TipoMovimentacao, Observable<Categoria[]>>();

  listar(tipo: TipoMovimentacao): Observable<Categoria[]> {
    let lista = this.cache.get(tipo);
    if (!lista) {
      lista = this.http.get<Categoria[]>(`${API_URL}/api/movements/categories`, { params: { type: tipo } }).pipe(
        catchError((erro) => {
          this.cache.delete(tipo);
          return throwError(() => erro);
        }),
        shareReplay(1),
      );
      this.cache.set(tipo, lista);
    }
    return lista;
  }
}
