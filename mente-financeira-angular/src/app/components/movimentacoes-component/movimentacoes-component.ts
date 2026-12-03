import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { catchError, forkJoin, of, Subscription } from 'rxjs';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { RequerCarteiraComponent } from '../requer-carteira-component/requer-carteira-component';
import { ItemMovimentacaoComponent } from '../item-movimentacao-component/item-movimentacao-component';
import { NovaMovimentacaoComponent } from '../nova-movimentacao-component/nova-movimentacao-component';
import { ExcluirMovimentacaoComponent } from '../excluir-movimentacao-component/excluir-movimentacao-component';
import { FiltroCategoriaComponent } from '../filtro-categoria-component/filtro-categoria-component';
import { SeletorMesComponent } from '../seletor-mes-component/seletor-mes-component';
import { ContagemMoedaDirective } from '../../directives/contagem-moeda.directive';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { CategoriaService } from '../../services/categoria/categoria-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { AnaliseMensal } from '../../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { agruparPorDia, CategoriasDoFiltro, efeitoExclusao, juntarCategorias } from '../../utils/historico';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { formatarMesAno, lerDataHora } from '../../utils/formatar-data';
import { mesDaUrl, primeiroDiaDoMes, tomDoTipo } from '../../utils/mes';

/** Quantas movimentações cada "Carregar mais" traz. */
export const TAMANHO_PAGINA = 20;
const TEMPO_AVISO_MS = 5000;

type EstadoLista = 'carregando' | 'erro' | 'pronto';

/** Opções do filtro de tipo (null = todos os tipos). */
const OPCOES_TIPO: { valor: TipoMovimentacao | null; rotulo: string; icone: string[] }[] = [
  { valor: null, rotulo: 'Todas', icone: ['M4 7h13M17 7l-3-3M17 7l-3 3', 'M20 17H7M7 17l3-3M7 17l3 3'] },
  { valor: 'ENTRADA', rotulo: 'Depósitos', icone: ['M17 7 7 17M17 17H7V7'] },
  { valor: 'RETIRADA', rotulo: 'Retiradas', icone: ['M7 17 17 7M7 7h10v10'] },
];

/**
 * Aba Movimentações: o histórico mês a mês, com o resumo do mês, filtro por tipo ou por
 * categoria (o backend aceita um de cada vez), "Carregar mais" e exclusão com estorno.
 * Sem carteira, o RequerCarteiraComponent mostra o aviso e nada é buscado.
 */
@Component({
  selector: 'app-movimentacoes-component',
  imports: [
    CabecalhoPaginaComponent,
    RequerCarteiraComponent,
    ItemMovimentacaoComponent,
    NovaMovimentacaoComponent,
    ExcluirMovimentacaoComponent,
    FiltroCategoriaComponent,
    SeletorMesComponent,
    ContagemMoedaDirective,
  ],
  templateUrl: './movimentacoes-component.html',
  styleUrl: './movimentacoes-component.scss',
})
export class MovimentacoesComponent {
  private readonly movimentacaoService = inject(MovimentacaoService);
  private readonly carteiraService = inject(CarteiraService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly usuario = inject(UsuarioService).usuario;
  private readonly hoje = new Date();
  private readonly mesAtual = primeiroDiaDoMes(this.hoje);

  readonly temCarteira = this.carteiraService.temCarteira;

  // ---------- Filtros ----------
  /** Primeiro dia do mês exibido. */
  readonly mes = signal(this.mesAtual);
  readonly tipo = signal<TipoMovimentacao | null>(null);
  readonly categoriaId = signal<number | null>(null);
  readonly opcoesTipo = OPCOES_TIPO;
  readonly categorias = signal<CategoriasDoFiltro>({ deposito: [], retirada: [], ambos: [] });

  readonly nomeMes = computed(() => formatarMesAno(this.mes()));
  readonly ehMesAtual = computed(() => this.mes().getTime() === this.mesAtual.getTime());
  readonly podeAvancar = computed(() => this.mes() < this.mesAtual);
  /** Não volta para antes do mês em que a conta foi criada (se a data for conhecida). */
  readonly podeVoltar = computed(() => {
    const criacao = lerDataHora(this.usuario()?.creationDate);
    return !criacao || this.mes() > primeiroDiaDoMes(criacao);
  });
  readonly filtroAtivo = computed(() => this.tipo() !== null || this.categoriaId() !== null);
  readonly categoriaEscolhida = computed(() => {
    const id = this.categoriaId();
    const { deposito, retirada, ambos } = this.categorias();
    return [...deposito, ...retirada, ...ambos].find((c) => c.movementCategoryId === id) ?? null;
  });
  /**
   * O tipo mostrado no seletor: com uma categoria escolhida, é o tipo dela (Mercado → Retiradas;
   * as que valem para os dois → Todas), porque é isso que a lista está mostrando.
   */
  readonly tipoExibido = computed(() => {
    const categoria = this.categoriaEscolhida();
    return categoria ? categoria.movementType : this.tipo();
  });
  readonly indiceTipo = computed(() => OPCOES_TIPO.findIndex((o) => o.valor === this.tipoExibido()));
  /** Tom da pílula do seletor de tipo: verde nos depósitos, dourado nas retiradas. */
  readonly tomTipo = computed(() => tomDoTipo(this.tipoExibido()));

  // ---------- Lista ----------
  readonly estado = signal<EstadoLista>('carregando');
  /** Atualizando com a lista antiga ainda na tela (troca de filtro, depois de excluir...). */
  readonly atualizando = signal(false);
  readonly carregandoMais = signal(false);
  readonly itens = signal<Movimentacao[]>([]);
  readonly total = signal(0);
  /** Quantas páginas já estão na tela (para recarregar o mesmo tanto depois de uma mudança). */
  private paginasCarregadas = 1;
  private requisicaoLista: Subscription | null = null;

  readonly grupos = computed(() => agruparPorDia(this.itens(), this.hoje));
  readonly temMais = computed(() => this.itens().length < this.total());
  /** "12 movimentações", "3 retiradas", "2 movimentações em Mercado"... */
  readonly resumoContagem = computed(() => {
    const total = this.total();
    const plural = total !== 1;
    const categoria = this.categoriaEscolhida();
    if (categoria) return `${total} ${plural ? 'movimentações' : 'movimentação'} em ${categoria.name}`;
    if (this.tipo() === 'ENTRADA') return `${total} ${plural ? 'depósitos' : 'depósito'}`;
    if (this.tipo() === 'RETIRADA') return `${total} ${plural ? 'retiradas' : 'retirada'}`;
    return `${total} ${plural ? 'movimentações' : 'movimentação'}`;
  });

  // ---------- Resumo do mês e saldo ----------
  readonly analise = signal<AnaliseMensal | null>(null);
  readonly falhouResumo = signal(false);
  readonly saldo = signal<number | null>(null);
  readonly entradas = computed(() => this.analise()?.income ?? 0);
  readonly saidas = computed(() => this.analise()?.withdrawal ?? 0);
  readonly resultado = computed(() => this.entradas() - this.saidas());

  // ---------- Diálogos e aviso ----------
  readonly tipoNovaMovimentacao = signal<TipoMovimentacao | null>(null);
  readonly paraExcluir = signal<Movimentacao | null>(null);
  readonly aviso = signal<{ texto: string; erro: boolean } | null>(null);
  private timerAviso: ReturnType<typeof setTimeout> | null = null;

  readonly formatarMoeda = formatarMoeda;

  constructor() {
    this.aplicarFiltroDaUrl();

    // A lista só é buscada com a carteira confirmada; muda junto com mês, tipo e categoria
    effect(() => {
      const filtro = { mes: this.mes(), tipo: this.tipo(), categoriaId: this.categoriaId() };
      if (this.temCarteira() !== true) return;
      untracked(() => {
        this.paginasCarregadas = 1;
        this.carregarLista(filtro.mes);
      });
    });

    // O resumo só depende do mês
    effect(() => {
      const mes = this.mes();
      if (this.temCarteira() !== true) return;
      untracked(() => this.carregarResumo(mes));
    });

    // Saldo e categorias: uma vez, quando a carteira é confirmada
    effect(() => {
      if (this.temCarteira() !== true) return;
      untracked(() => {
        this.carregarSaldo();
        this.carregarCategorias();
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.requisicaoLista?.unsubscribe();
      if (this.timerAviso) clearTimeout(this.timerAviso);
    });
  }

  /**
   * Vindo de outra aba já filtrada (Categorias → "Ver no histórico"): ?categoria=5&mes=2026-11.
   * Um mês futuro ou inválido é ignorado.
   */
  private aplicarFiltroDaUrl(): void {
    const params = inject(ActivatedRoute).snapshot.queryParamMap;
    const mes = mesDaUrl(params.get('mes'));
    if (mes && mes <= this.mesAtual) this.mes.set(mes);
    const categoria = Number(params.get('categoria'));
    if (Number.isInteger(categoria) && categoria > 0) this.categoriaId.set(categoria);
  }

  // ---------- Ações dos filtros ----------
  mudarMes(passo: number): void {
    if ((passo > 0 && !this.podeAvancar()) || (passo < 0 && !this.podeVoltar())) return;
    const atual = this.mes();
    this.mes.set(new Date(atual.getFullYear(), atual.getMonth() + passo, 1));
  }

  irParaMesAtual(): void {
    this.mes.set(this.mesAtual);
  }

  /** Tipo e categoria não se combinam no backend: escolher um tipo limpa a categoria. */
  escolherTipo(tipo: TipoMovimentacao | null): void {
    this.categoriaId.set(null);
    this.tipo.set(tipo);
  }

  /**
   * A categoria já diz o tipo (o backend aceita um filtro por vez): o tipo escolhido sai e o seletor
   * passa a mostrar o tipo da categoria. null = todas as categorias (mantém o tipo que aparecia).
   */
  escolherCategoria(categoria: Categoria | null): void {
    const tipoAntes = this.tipoExibido();
    this.categoriaId.set(categoria?.movementCategoryId ?? null);
    this.tipo.set(categoria ? null : tipoAntes);
  }

  limparFiltros(): void {
    this.tipo.set(null);
    this.categoriaId.set(null);
  }

  // ---------- Lista ----------
  tentarDeNovo(): void {
    this.carregarLista(this.mes());
  }

  carregarMais(): void {
    if (this.carregandoMais() || !this.temMais()) return;
    this.carregandoMais.set(true);
    const pagina = this.paginasCarregadas;
    this.movimentacaoService
      .buscarHistorico({ ...this.filtroDaBusca(this.mes()), pagina, tamanho: TAMANHO_PAGINA })
      .subscribe({
        next: (resposta) => {
          const novas = resposta.content ?? [];
          const ids = new Set(this.itens().map((m) => m.movementId));
          this.itens.update((lista) => [...lista, ...novas.filter((m) => !ids.has(m.movementId))]);
          this.total.set(resposta.page?.totalElements ?? this.itens().length);
          this.paginasCarregadas = pagina + 1;
          this.carregandoMais.set(false);
        },
        error: () => {
          this.carregandoMais.set(false);
          this.mostrarAviso('Não foi possível carregar mais movimentações. Tente de novo.', true);
        },
      });
  }

  // ---------- Depósito / retirada ----------
  abrirNovaMovimentacao(tipo: TipoMovimentacao): void {
    this.tipoNovaMovimentacao.set(tipo);
  }

  /** A movimentação nova é de agora: volta para o mês atual (se estiver em outro) e atualiza tudo. */
  aoRegistrarMovimentacao(): void {
    const tipo = this.tipoNovaMovimentacao();
    this.tipoNovaMovimentacao.set(null);
    this.mostrarAviso(tipo === 'ENTRADA' ? 'Depósito registrado.' : 'Retirada registrada.');
    if (!this.ehMesAtual()) {
      this.mes.set(this.mesAtual); // os efeitos recarregam lista e resumo
    } else {
      this.carregarLista(this.mes());
      this.carregarResumo(this.mes());
    }
    this.carregarSaldo();
  }

  // ---------- Exclusão ----------
  pedirExclusao(mov: Movimentacao): void {
    this.paraExcluir.set(mov);
  }

  /** Excluída no backend: some da lista na hora e o resto (totais, saldo, páginas) é atualizado. */
  aoExcluir(mov: Movimentacao): void {
    this.paraExcluir.set(null);
    const { sai, saldoDepois } = efeitoExclusao(mov, this.saldo());
    this.itens.update((lista) => lista.filter((m) => m.movementId !== mov.movementId));
    this.total.update((t) => Math.max(0, t - 1));
    if (saldoDepois !== null) this.saldo.set(saldoDepois);

    const valor = formatarMoeda(mov.movedAmount);
    this.mostrarAviso(
      sai
        ? `Depósito excluído: ${valor} saíram do seu saldo.`
        : `Retirada excluída: ${valor} voltaram para o seu saldo.`,
    );

    this.carregarLista(this.mes(), true);
    this.carregarResumo(this.mes());
    this.carregarSaldo();
  }

  fecharAviso(): void {
    this.aviso.set(null);
  }

  // ---------- Carregamentos ----------
  private filtroDaBusca(mes: Date) {
    return {
      inicio: mes,
      fim: new Date(mes.getFullYear(), mes.getMonth() + 1, 0),
      tipo: this.tipo(),
      categoriaId: this.categoriaId(),
    };
  }

  /**
   * Busca do começo o mesmo número de páginas que já está na tela. Com a lista antiga na tela,
   * ela fica esmaecida em vez de virar esqueleto. `silencioso` = nem esmaece (depois de excluir).
   */
  private carregarLista(mes: Date, silencioso = false): void {
    this.requisicaoLista?.unsubscribe();
    if (this.estado() !== 'pronto') this.estado.set('carregando');
    else if (!silencioso) this.atualizando.set(true);

    this.requisicaoLista = this.movimentacaoService
      .buscarHistorico({ ...this.filtroDaBusca(mes), pagina: 0, tamanho: TAMANHO_PAGINA * this.paginasCarregadas })
      .subscribe({
        next: (resposta) => {
          const conteudo = resposta.content ?? [];
          this.itens.set(conteudo);
          this.total.set(resposta.page?.totalElements ?? conteudo.length);
          this.estado.set('pronto');
          this.atualizando.set(false);
        },
        error: () => {
          this.atualizando.set(false);
          if (silencioso && this.estado() === 'pronto') return; // a lista já está certa localmente
          this.itens.set([]);
          this.estado.set('erro');
        },
      });
  }

  private carregarResumo(mes: Date): void {
    this.falhouResumo.set(false);
    this.movimentacaoService.analisarMes(mes.getMonth() + 1, mes.getFullYear()).subscribe({
      next: (analise) => {
        // Ignora respostas de um mês que já não está na tela
        if (mes.getTime() === this.mes().getTime()) this.analise.set(analise);
      },
      error: () => {
        if (mes.getTime() !== this.mes().getTime()) return;
        this.analise.set(null);
        this.falhouResumo.set(true);
      },
    });
  }

  private carregarSaldo(): void {
    this.carteiraService
      .buscarSaldo()
      .pipe(catchError(() => of({ balance: this.saldo() })))
      .subscribe(({ balance }) => this.saldo.set(balance));
  }

  /** As duas listas do backend (entrada e retirada) viram as opções do filtro. Se falhar, o filtro só tem "Todas". */
  private carregarCategorias(): void {
    forkJoin([this.categoriaService.listar('ENTRADA'), this.categoriaService.listar('RETIRADA')])
      .pipe(catchError(() => of([[], []])))
      .subscribe(([entrada, retirada]) => this.categorias.set(juntarCategorias(entrada, retirada)));
  }

  private mostrarAviso(texto: string, erro = false): void {
    if (this.timerAviso) clearTimeout(this.timerAviso);
    this.aviso.set({ texto, erro });
    this.timerAviso = setTimeout(() => this.aviso.set(null), TEMPO_AVISO_MS);
  }
}
