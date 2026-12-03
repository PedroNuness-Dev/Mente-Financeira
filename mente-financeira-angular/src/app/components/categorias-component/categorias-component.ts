import { Component, computed, DestroyRef, effect, HostListener, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, Subscription } from 'rxjs';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { RequerCarteiraComponent } from '../requer-carteira-component/requer-carteira-component';
import { SeletorMesComponent } from '../seletor-mes-component/seletor-mes-component';
import { ItemMovimentacaoComponent } from '../item-movimentacao-component/item-movimentacao-component';
import { ContagemMoedaDirective } from '../../directives/contagem-moeda.directive';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { AnaliseMensal } from '../../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import {
  humorDaVariacao,
  LinhaCategoria,
  maiorAumento,
  montarRanking,
  resumirTipo,
  Variacao,
} from '../../utils/analise-categorias';
import { iconeCategoria } from '../../utils/icones-categoria';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { formatarMesAno, lerDataHora } from '../../utils/formatar-data';
import { mesParaUrl, nomeDoMes, primeiroDiaDoMes, somarMeses, tomDoTipo, ultimoDiaDoMes } from '../../utils/mes';

/** Quantas movimentações da categoria o detalhe mostra (o resto fica no histórico). */
export const MOVIMENTACOES_NO_DETALHE = 5;
/**
 * Uma categoria que vale para os dois tipos devolve depósitos e retiradas juntos (o backend aceita
 * um filtro por vez): busca uma página maior e separa o tipo aqui.
 */
const BUSCA_DO_DETALHE = 30;

type Estado = 'carregando' | 'erro' | 'pronto';

const OPCOES_TIPO: { valor: TipoMovimentacao; rotulo: string; icone: string }[] = [
  { valor: 'RETIRADA', rotulo: 'Retiradas', icone: 'M7 17 17 7M7 7h10v10' },
  { valor: 'ENTRADA', rotulo: 'Depósitos', icone: 'M17 7 7 17M17 17H7V7' },
];

/**
 * Aba Categorias: análise do mês por categoria. Para onde foi o dinheiro (retiradas) ou de onde veio
 * (depósitos), comparado ao mês anterior, com o detalhe de cada categoria e as que ficaram sem uso.
 * As categorias são do sistema: aqui só se lê. Sem carteira, o RequerCarteiraComponent mostra o aviso.
 */
@Component({
  selector: 'app-categorias-component',
  imports: [
    CabecalhoPaginaComponent,
    RequerCarteiraComponent,
    SeletorMesComponent,
    ItemMovimentacaoComponent,
    ContagemMoedaDirective,
    RouterLink,
  ],
  templateUrl: './categorias-component.html',
  styleUrl: './categorias-component.scss',
})
export class CategoriasComponent {
  private readonly movimentacaoService = inject(MovimentacaoService);
  private readonly usuario = inject(UsuarioService).usuario;
  private readonly mesAtual = primeiroDiaDoMes(new Date());

  readonly temCarteira = inject(CarteiraService).temCarteira;

  // ---------- Mês e tipo ----------
  readonly mes = signal(this.mesAtual);
  readonly tipo = signal<TipoMovimentacao>('RETIRADA');
  readonly opcoesTipo = OPCOES_TIPO;

  readonly nomeMes = computed(() => formatarMesAno(this.mes()));
  readonly mesCurto = computed(() => nomeDoMes(this.mes()));
  readonly mesAnteriorCurto = computed(() => nomeDoMes(somarMeses(this.mes(), -1)));
  readonly ehMesAtual = computed(() => this.mes().getTime() === this.mesAtual.getTime());
  readonly podeAvancar = computed(() => this.mes() < this.mesAtual);
  readonly podeVoltar = computed(() => {
    const criacao = lerDataHora(this.usuario()?.creationDate);
    return !criacao || this.mes() > primeiroDiaDoMes(criacao);
  });
  readonly indiceTipo = computed(() => OPCOES_TIPO.findIndex((o) => o.valor === this.tipo()));
  readonly tom = computed(() => tomDoTipo(this.tipo()));
  /** "retiradas" / "depósitos", para o meio das frases. */
  readonly palavraTipo = computed(() => (this.tipo() === 'ENTRADA' ? 'depósitos' : 'retiradas'));

  // ---------- Análise do mês e do anterior ----------
  readonly estado = signal<Estado>('carregando');
  readonly atual = signal<AnaliseMensal | null>(null);
  readonly anterior = signal<AnaliseMensal | null>(null);
  private requisicaoAnalise: Subscription | null = null;

  readonly resumo = computed(() => resumirTipo(this.atual(), this.anterior(), this.tipo()));
  readonly ranking = computed(() => montarRanking(this.atual(), this.anterior(), this.tipo()));
  readonly destaque = computed(() => (this.resumo().temBase ? maiorAumento(this.ranking()) : null));
  readonly humorResumo = computed(() => humorDaVariacao(this.resumo().variacao, this.tipo()));

  // ---------- Categoria em detalhe ----------
  /** A que a pessoa escolheu (null = nenhuma). No celular, escolher abre o detalhe numa folha. */
  readonly escolhidaId = signal<number | null>(null);
  /** No desktop o painel nunca fica vazio: sem escolha, mostra a maior categoria do mês. */
  readonly exibida = computed<LinhaCategoria | null>(() => {
    const ranking = this.ranking();
    return ranking.find((l) => l.categoria.movementCategoryId === this.escolhidaId()) ?? ranking[0] ?? null;
  });
  readonly estadoDetalhe = signal<Estado>('carregando');
  readonly movimentacoesDetalhe = signal<Movimentacao[]>([]);
  private requisicaoDetalhe: Subscription | null = null;

  /** Comparação da categoria exibida: as duas barras na mesma escala. */
  readonly comparacao = computed(() => {
    const linha = this.exibida();
    if (!linha) return null;
    const maior = Math.max(linha.total, linha.totalAnterior) || 1;
    return {
      atual: (linha.total / maior) * 100,
      anterior: (linha.totalAnterior / maior) * 100,
    };
  });
  readonly linkHistorico = computed(() => {
    const linha = this.exibida();
    return linha ? { categoria: linha.categoria.movementCategoryId, mes: mesParaUrl(this.mes()) } : null;
  });

  readonly limiteDetalhe = MOVIMENTACOES_NO_DETALHE;
  /** Fatia inteira ("17"), como o ranking mostra. */
  readonly arredondar = Math.round;
  readonly formatarMoeda = formatarMoeda;
  readonly iconeCategoria = iconeCategoria;
  readonly humorDaVariacao = humorDaVariacao;

  constructor() {
    // A análise muda com o mês (o tipo só muda a leitura, não a busca)
    effect(() => {
      const mes = this.mes();
      if (this.temCarteira() !== true) return;
      untracked(() => this.carregarAnalise(mes));
    });

    // Movimentações da categoria exibida, no mês e no tipo da tela
    effect(() => {
      const linha = this.exibida();
      const mes = this.mes();
      const tipo = this.tipo();
      untracked(() => this.carregarDetalhe(linha, mes, tipo));
    });

    inject(DestroyRef).onDestroy(() => {
      this.requisicaoAnalise?.unsubscribe();
      this.requisicaoDetalhe?.unsubscribe();
    });
  }

  mudarMes(passo: number): void {
    if ((passo > 0 && !this.podeAvancar()) || (passo < 0 && !this.podeVoltar())) return;
    this.mes.set(somarMeses(this.mes(), passo));
  }

  irParaMesAtual(): void {
    this.mes.set(this.mesAtual);
  }

  escolherTipo(tipo: TipoMovimentacao): void {
    if (tipo === this.tipo()) return;
    this.escolhidaId.set(null);
    this.tipo.set(tipo);
  }

  escolherCategoria(linha: LinhaCategoria): void {
    this.escolhidaId.set(linha.categoria.movementCategoryId);
  }

  /** Fecha a folha do celular (no desktop o painel continua, com a maior categoria). */
  @HostListener('document:keydown.escape')
  fecharDetalhe(): void {
    this.escolhidaId.set(null);
  }

  tentarDeNovo(): void {
    this.carregarAnalise(this.mes());
  }

  /** "+40%", "−25%", "nova", "igual". */
  textoVariacao(variacao: Variacao): string {
    switch (variacao.direcao) {
      case 'subiu':
        return `+${variacao.percentual}%`;
      case 'caiu':
        return `−${variacao.percentual}%`;
      case 'nova':
        return 'nova';
      default:
        return 'igual';
    }
  }

  /** Frase da comparação no detalhe: "R$ 82,40 a mais que em novembro". */
  fraseComparacao(linha: LinhaCategoria): string {
    const mes = this.mesAnteriorCurto();
    const v = linha.variacao;
    if (v.direcao === 'subiu') return `${formatarMoeda(v.diferenca)} a mais que em ${mes} (+${v.percentual}%)`;
    if (v.direcao === 'caiu') return `${formatarMoeda(v.diferenca)} a menos que em ${mes} (−${v.percentual}%)`;
    if (v.direcao === 'nova') return `Não teve ${this.palavraTipo()} nesta categoria em ${mes}`;
    return `O mesmo valor de ${mes}`;
  }

  private carregarAnalise(mes: Date): void {
    this.requisicaoAnalise?.unsubscribe();
    this.estado.set('carregando');
    const anterior = somarMeses(mes, -1);
    this.requisicaoAnalise = forkJoin([
      this.movimentacaoService.analisarPeriodo(mes, ultimoDiaDoMes(mes)),
      // Sem o mês anterior a tela ainda funciona, só sem comparação
      this.movimentacaoService.analisarPeriodo(anterior, ultimoDiaDoMes(anterior)).pipe(catchError(() => of(null))),
    ]).subscribe({
      next: ([atual, doAnterior]) => {
        this.atual.set(atual);
        this.anterior.set(doAnterior);
        this.estado.set('pronto');
      },
      error: () => {
        this.atual.set(null);
        this.anterior.set(null);
        this.estado.set('erro');
      },
    });
  }

  private carregarDetalhe(linha: LinhaCategoria | null, mes: Date, tipo: TipoMovimentacao): void {
    this.requisicaoDetalhe?.unsubscribe();
    if (!linha) {
      this.movimentacoesDetalhe.set([]);
      return;
    }
    this.estadoDetalhe.set('carregando');
    this.requisicaoDetalhe = this.movimentacaoService
      .buscarHistorico({
        inicio: mes,
        fim: ultimoDiaDoMes(mes),
        categoriaId: linha.categoria.movementCategoryId,
        pagina: 0,
        tamanho: BUSCA_DO_DETALHE,
      })
      .pipe(map((pagina) => (pagina.content ?? []).filter((m) => m.movementType === tipo)))
      .subscribe({
        next: (lista) => {
          this.movimentacoesDetalhe.set(lista);
          this.estadoDetalhe.set('pronto');
        },
        error: () => this.estadoDetalhe.set('erro'),
      });
  }
}
