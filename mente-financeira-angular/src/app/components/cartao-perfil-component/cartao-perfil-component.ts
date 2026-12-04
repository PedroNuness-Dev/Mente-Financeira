import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, filter, forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { formatarDataBr, lerDataHora } from '../../utils/formatar-data';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { calcularNivel, mesesComRegistro, NIVEIS, textoFaltam } from '../../utils/jornada';

/**
 * Até quantas movimentações recentes olhar para contar os meses com registro.
 * Os níveis pedem no máximo 6 meses; com 300 registros isso já fica garantido.
 */
const LIMITE_PARA_MESES = 300;

/** Tudo o que a pessoa fez desde que entrou no app. */
export interface Jornada {
  entradas: number;
  saidas: number;
  registros: number;
  meses: number;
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
 * Os números vêm da análise do período "cadastro → hoje" e da contagem do histórico.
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

  constructor() {
    toObservable(this.usuario)
      .pipe(
        map((u) => u?.creationDate),
        filter((criacao): criacao is string => !!criacao),
        distinctUntilChanged(),
        switchMap((criacao) => this.carregar(criacao)),
        takeUntilDestroyed(),
      )
      .subscribe((jornada) => this.jornada.set(jornada));
  }

  /** Sem carteira (ou se algo falhar), os números ficam zerados em vez de quebrar o cartão. */
  private carregar(criacao: string): Observable<Jornada> {
    const inicio = lerDataHora(criacao) ?? new Date();
    return forkJoin({
      analise: this.movimentacaoService.analisarPeriodo(inicio, new Date()).pipe(catchError(() => of(null))),
      registros: this.movimentacaoService.contarTodas().pipe(catchError(() => of(0))),
    }).pipe(
      switchMap(({ analise, registros }) => {
        const meses$ =
          registros > 0
            ? this.movimentacaoService.buscarUltimas(Math.min(registros, LIMITE_PARA_MESES)).pipe(
                map(mesesComRegistro),
                catchError(() => of(0)),
              )
            : of(0);
        return meses$.pipe(
          map((meses) => ({
            entradas: analise?.income ?? 0,
            saidas: analise?.withdrawal ?? 0,
            registros,
            meses,
          })),
        );
      }),
    );
  }
}
