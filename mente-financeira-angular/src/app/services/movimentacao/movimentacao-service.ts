import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { API_URL } from '../../api';
import { AnaliseMensal } from '../../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao, Pagina } from '../../interfaces/movimentacao/Movimentacao';
import { ResumoMovimentacoes } from '../../interfaces/movimentacao/ResumoMovimentacoes';

import { formatarDataIso } from '../../utils/formatar-data';
import { TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';

/** Campos de ordenação que o backend aceita (os outros respondem 400). */
export type OrdenacaoMovimentacoes = 'executionDate,desc' | 'movedAmount,desc';

/**
 * Filtros do histórico. O backend aceita um filtro por vez: tipo OU categoria.
 * Por isso a categoria, quando existe, ganha do tipo (que nem chega a ser enviado).
 */
export interface FiltroHistorico {
  inicio: Date;
  fim: Date;
  tipo?: TipoMovimentacao | null;
  categoriaId?: number | null;
  pagina: number;
  tamanho: number;
}

@Injectable({
  providedIn: 'root',
})
export class MovimentacaoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/api/user/wallet/movements`;

  /**
   * Resumo de um período: entradas, saídas, saldo atual e totais por categoria.
   * As duas datas são inclusivas (o backend busca até 23:59:59 do dia final).
   */
  analisarPeriodo(inicio: Date, fim: Date) {
    return this.http.get<AnaliseMensal>(`${this.url}/analysis`, {
      params: { initialDate: formatarDataIso(inicio), finalDate: formatarDataIso(fim) },
    });
  }

  /** Resumo do mês inteiro (mes de 1 a 12), do dia 1 ao último dia. */
  analisarMes(mes: number, ano: number) {
    // Dia 0 do mês seguinte = último dia deste mês
    return this.analisarPeriodo(new Date(ano, mes - 1, 1), new Date(ano, mes, 0));
  }

  /**
   * Uma página das movimentações de um período (datas inclusivas). Devolve a página
   * inteira, com `page.totalElements`, para quem precisa contar quantas houve.
   */
  buscarDoPeriodo(inicio: Date, fim: Date, tamanho: number, ordenacao: OrdenacaoMovimentacoes = 'executionDate,desc') {
    return this.http.get<Pagina<Movimentacao>>(this.url, {
      params: {
        initialDate: formatarDataIso(inicio),
        finalDate: formatarDataIso(fim),
        page: 0,
        size: tamanho,
        sort: ordenacao,
      },
    });
  }

  /**
   * Histórico de um período com filtro por tipo ou por categoria (datas inclusivas),
   * da movimentação mais nova para a mais antiga.
   */
  buscarHistorico(filtro: FiltroHistorico) {
    const params: Record<string, string | number> = {
      initialDate: formatarDataIso(filtro.inicio),
      finalDate: formatarDataIso(filtro.fim),
      page: filtro.pagina,
      size: filtro.tamanho,
      sort: 'executionDate,desc',
    };
    if (filtro.categoriaId != null) params['movementCategory'] = filtro.categoriaId;
    else if (filtro.tipo) params['movementType'] = filtro.tipo;
    return this.http.get<Pagina<Movimentacao>>(this.url, { params });
  }

  /**
   * Exclui uma movimentação e desfaz o efeito dela no saldo (PUT /wallet/rollback/movement/{id}, 204):
   * um depósito excluído sai do saldo; uma retirada excluída volta para ele.
   */
  excluir(movimentacaoId: number) {
    return this.http.put<void>(`${API_URL}/api/user/wallet/rollback/movement/${movimentacaoId}`, null);
  }

  /** Quantas movimentações o usuário tem, em todo o histórico (pede uma página de 1 e lê o total). */
  contarTodas() {
    return this.http
      .get<Pagina<Movimentacao>>(this.url, { params: { page: 0, size: 1 } })
      .pipe(map((pagina) => pagina.page?.totalElements ?? pagina.content?.length ?? 0));
  }

  /**
   * Totais e contagens de todo o histórico, calculados numa consulta só no backend.
   * Sem carteira, o backend devolve tudo zerado (200).
   */
  buscarResumo() {
    return this.http.get<ResumoMovimentacoes>(`${this.url}/summary`);
  }

  /** As movimentações mais recentes (o backend ordena da mais nova para a mais antiga). */
  buscarUltimas(quantidade: number) {
    return this.http
      .get<Pagina<Movimentacao>>(this.url, { params: { page: 0, size: quantidade } })
      .pipe(map((pagina) => pagina.content ?? []));
  }
}
