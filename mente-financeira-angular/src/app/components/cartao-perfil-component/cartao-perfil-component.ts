import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { ResumoMovimentacoes } from '../../interfaces/movimentacao/ResumoMovimentacoes';
import { formatarDataBr } from '../../utils/formatar-data';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { calcularNivel, NIVEIS, textoFaltam } from '../../utils/jornada';

/** Tudo o que a pessoa fez desde que entrou no app. */
export interface Jornada {
  entradas: number;
  saidas: number;
  registros: number;
  depositos: number;
  retiradas: number;
  meses: number;
}

const JORNADA_VAZIA: Jornada = { entradas: 0, saidas: 0, registros: 0, depositos: 0, retiradas: 0, meses: 0 };

/** Traduz o resumo do backend para os nomes do cartão. */
export function jornadaDoResumo(r: ResumoMovimentacoes): Jornada {
  return {
    entradas: Number(r.totalIncome) || 0,
    saidas: Number(r.totalWithdrawal) || 0,
    registros: r.movementCountTotal ?? 0,
    depositos: r.movementCountDeposit ?? 0,
    retiradas: r.movementCountWithdrawal ?? 0,
    meses: r.activeMonths ?? 0,
  };
}

/** "1 depósito", "3 retiradas". */
export function contagem(qtd: number, singular: string, plural: string): string {
  return `${qtd} ${qtd === 1 ? singular : plural}`;
}

/** Até duas iniciais do nome, para o avatar. */
export function iniciaisDe(nome: string | undefined): string {
  return (nome ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('');
}

/** Raio do anel de progresso em volta do avatar (viewBox 100×100). */
const RAIO_ANEL = 46;
const VOLTA_ANEL = 2 * Math.PI * RAIO_ANEL;

/**
 * Cartão de perfil da aba Conta: quem é, desde quando, o nível na jornada (pelo hábito de
 * registrar) e os números desde o cadastro (total movimentado, entradas, saídas, registros).
 * Os números vêm do resumo do histórico (`GET .../movements/summary`).
 */
@Component({
  selector: 'app-cartao-perfil',
  imports: [NgTemplateOutlet],
  templateUrl: './cartao-perfil-component.html',
  styleUrl: './cartao-perfil-component.scss',
})
export class CartaoPerfilComponent {
  private readonly movimentacaoService = inject(MovimentacaoService);

  readonly usuario = inject(UsuarioService).usuario;
  readonly jornada = signal<Jornada | null>(null);

  readonly niveis = NIVEIS;
  readonly voltaAnel = VOLTA_ANEL;
  readonly raioAnel = RAIO_ANEL;
  readonly formatarMoeda = formatarMoeda;

  readonly iniciais = computed(() => iniciaisDe(this.usuario()?.name));
  readonly membroDesde = computed(() => formatarDataBr(this.usuario()?.creationDate));

  readonly progresso = computed(() => {
    const j = this.jornada();
    return calcularNivel({ registros: j?.registros ?? 0, meses: j?.meses ?? 0 });
  });
  readonly faltam = computed(() => textoFaltam(this.progresso().faltam));
  readonly percentual = computed(() => Math.round(this.progresso().progresso * 100));
  /** Quanto do anel do avatar fica vazio (stroke-dashoffset). */
  readonly anelVazio = computed(() => VOLTA_ANEL * (1 - this.progresso().progresso));

  readonly total = computed(() => {
    const j = this.jornada();
    return j ? j.entradas + j.saidas : 0;
  });

  readonly contagem = contagem;

  constructor() {
    // Uma requisição só: o backend soma, conta e acha os meses com registro.
    // Se algo falhar, os números ficam zerados em vez de quebrar o cartão.
    this.movimentacaoService
      .buscarResumo()
      .pipe(
        map(jornadaDoResumo),
        catchError(() => of(JORNADA_VAZIA)),
        takeUntilDestroyed(),
      )
      .subscribe((jornada) => this.jornada.set(jornada));
  }
}
