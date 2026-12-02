import { Component, computed, effect, ElementRef, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { SplashService } from '../../services/splash/splash-service';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { OnboardingService } from '../../services/onboarding/onboarding-service';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { AnaliseMensal } from '../../interfaces/movimentacao/AnaliseMensal';
import { Movimentacao, TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { NovaMovimentacaoComponent } from '../nova-movimentacao-component/nova-movimentacao-component';
import { OnboardingComponent } from '../onboarding-component/onboarding-component';
import { ConviteCarteiraComponent } from '../convite-carteira-component/convite-carteira-component';
import { ContagemMoedaDirective } from '../../directives/contagem-moeda.directive';
import { calcularRitmo, DestaquesDoMes, DIA_MINIMO_PROJECAO, encontrarDestaques, temBaseComparativo } from '../../utils/resumo-mes';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { formatarDataCurta, formatarDataPorExtenso } from '../../utils/formatar-data';

type Estado = 'carregando' | 'erro' | 'pronto';

const MAX_CATEGORIAS = 6;
const QTD_ULTIMAS = 5;
/** Quantas movimentações do mês buscar (as maiores primeiro) para achar os destaques. */
const QTD_DESTAQUES = 50;

/**
 * Visão geral: resumo financeiro do mês atual.
 * A existência da carteira (GET /api/user/wallet/check) decide entre
 * o convite de configuração inicial e o painel completo.
 */
@Component({
  selector: 'app-home-component',
  imports: [OnboardingComponent, ConviteCarteiraComponent, NovaMovimentacaoComponent, ContagemMoedaDirective, RouterLink],
  templateUrl: './home-component.html',
  styleUrl: './home-component.scss',
})
export class HomeComponent implements OnInit {
  private readonly usuarioService = inject(UsuarioService);
  private readonly movimentacaoService = inject(MovimentacaoService);
  private readonly carteiraService = inject(CarteiraService);
  private readonly splash = inject(SplashService);
  private readonly onboarding = inject(OnboardingService);
  private readonly hoje = new Date();

  readonly usuario = this.usuarioService.usuario;
  readonly estado = signal<Estado>('carregando');
  readonly analise = signal<AnaliseMensal | null>(null);
  /** Saldo atual da carteira (GET /api/user/wallet/balance); null = ainda não há carteira. */
  readonly saldoCarteira = signal<number | null>(null);
  /** null = não foi possível carregar (a seção mostra um aviso em vez de quebrar a tela). */
  readonly ultimas = signal<Movimentacao[] | null>([]);
  /** Resumo do mês anterior, para comparar. null = sem dados (ou falhou). */
  readonly analiseAnterior = signal<AnaliseMensal | null>(null);
  /** Modal de configuração inicial: o estado mora no serviço, para sobreviver à troca de abas. */
  readonly mostrarOnboarding = this.onboarding.aberto;
  readonly temCarteira = signal(false);
  /** Maior entrada/saída e quantidade de movimentações do mês. null = ainda não carregou (ou falhou). */
  readonly destaques = signal<(DestaquesDoMes & { quantidade: number }) | null>(null);
  /**
   * Se os botões Depositar/Retirar do topo estão na tela. Quando saem (ao rolar no celular),
   * a barra flutuante com as mesmas ações aparece acima do dock.
   */
  readonly acoesVisiveis = signal(true);
  private readonly acoes = viewChild<ElementRef<HTMLElement>>('acoes');
  /** Tipo do diálogo de depósito/retirada aberto (null = fechado). */
  readonly tipoMovimentacao = signal<TipoMovimentacao | null>(null);

  readonly dataPorExtenso = formatarDataPorExtenso(this.hoje);
  private readonly mesAnterior = new Date(this.hoje.getFullYear(), this.hoje.getMonth() - 1, 1);
  readonly nomeMesAnterior = this.mesAnterior.toLocaleDateString('pt-BR', { month: 'long' });
  readonly nomeMes = this.hoje.toLocaleDateString('pt-BR', { month: 'long' });

  readonly saldo = computed(() => this.saldoCarteira() ?? 0);
  readonly entradas = computed(() => this.analise()?.income ?? 0);
  readonly saidas = computed(() => this.analise()?.withdrawal ?? 0);
  /** Resultado líquido do mês: o que entrou menos o que saiu. */
  readonly resultado = computed(() => this.entradas() - this.saidas());

  readonly situacao = computed(() => {
    const resultado = this.resultado();
    if (resultado > 0) return { rotulo: 'Positivo', tom: 'var(--primary-light)' } as const;
    if (resultado < 0) return { rotulo: 'Negativo', tom: 'var(--danger)' } as const;
    return { rotulo: 'No zero a zero', tom: 'var(--accent-gold)' } as const;
  });

  /** Quanto das entradas do mês já foi gasto (0 a 100+; null sem entradas). */
  readonly percentualGasto = computed(() => {
    const entradas = this.entradas();
    return entradas > 0 ? Math.round((this.saidas() / entradas) * 100) : null;
  });

  /** A cor do medidor acompanha a gravidade: tranquilo, atenção, estourou. */
  readonly tomUso = computed(() => {
    const uso = this.percentualGasto() ?? 0;
    if (uso > 100) return 'var(--danger)';
    if (uso >= 80) return 'var(--accent-gold)';
    return 'var(--primary-light)';
  });

  /** Variação em % contra o mês anterior (null quando não há base para comparar). */
  readonly comparativo = computed(() => {
    const anterior = this.analiseAnterior();
    const variacao = (atual: number, antes: number | undefined) =>
      antes && antes > 0 ? Math.round(((atual - antes) / antes) * 100) : null;
    return {
      entradas: variacao(this.entradas(), anterior?.income),
      saidas: variacao(this.saidas(), anterior?.withdrawal),
      entradasAntes: anterior?.income ?? 0,
      saidasAntes: anterior?.withdrawal ?? 0,
    };
  });

  /** Linhas do card de comparação; o tom diz se a variação é boa ou ruim para o usuário. */
  readonly linhasComparativo = computed(() => {
    const c = this.comparativo();
    const tom = (variacao: number | null, bomSubir: boolean) =>
      !variacao ? 'neutra' : (variacao > 0) === bomSubir ? 'boa' : 'ruim';
    return [
      { nome: 'Entradas', variacao: c.entradas, antes: c.entradasAntes, tom: tom(c.entradas, true) },
      { nome: 'Saídas', variacao: c.saidas, antes: c.saidasAntes, tom: tom(c.saidas, false) },
    ];
  });


  /** Saídas por categoria, da maior para a menor. */
  readonly gastosPorCategoria = computed(() => this.rankingPorCategoria('RETIRADA'));
  /** Entradas por categoria, da maior para a menor. */
  readonly entradasPorCategoria = computed(() => this.rankingPorCategoria('ENTRADA'));

  /** Nenhuma entrada nem saída no mês: a home mostra um convite só, em vez de vários cards vazios. */
  readonly mesVazio = computed(() => this.entradas() === 0 && this.saidas() === 0);
  /** Nenhuma movimentação em lugar nenhum (nem de meses anteriores): a lista de últimas some junto. */
  readonly semHistorico = computed(() => this.mesVazio() && this.ultimas()?.length === 0);
  /** O comparativo só aparece se o mês anterior teve movimentação (senão seria "sem base" em tudo). */
  readonly mostrarComparativo = computed(() => temBaseComparativo(this.analiseAnterior()));
  readonly ritmo = computed(() => calcularRitmo(this.entradas(), this.saidas(), this.hoje));
  readonly diaMinimoProjecao = DIA_MINIMO_PROJECAO;

  readonly ultimasFormatadas = computed(() =>
    (this.ultimas() ?? []).map((mov) => {
      const entrada = mov.movementType === 'ENTRADA';
      return {
        id: mov.movementId,
        entrada,
        categoria: mov.movementCategory.name,
        data: formatarDataCurta(mov.executionDate),
        valor: `${entrada ? '+' : '−'} ${formatarMoeda(mov.movedAmount)}`,
      };
    }),
  );

  constructor() {
    // Sem carteira, a configuração inicial abre sozinha só na primeira entrada da conta no app
    // (depois, só pelo botão). Espera a splash sair: o <dialog> fica na camada mais alta da
    // página e apareceria por cima dela. E espera o perfil, porque a lembrança é por usuário.
    effect(() => {
      const precisaConfigurar = this.estado() === 'pronto' && !this.temCarteira();
      const usuarioId = this.usuario()?.id;
      if (precisaConfigurar && !this.splash.ativa() && usuarioId !== undefined) {
        untracked(() => this.onboarding.abrirNaPrimeiraVez(usuarioId));
      }
    });
  }

  /** Observa os botões do topo; sem IntersectionObserver (ex.: testes), eles contam como visíveis. */
  private readonly observarAcoes = effect((onCleanup) => {
    const elemento = this.acoes()?.nativeElement;
    if (!elemento || typeof IntersectionObserver === 'undefined') {
      this.acoesVisiveis.set(true);
      return;
    }
    // A margem de cima desconta a barra superior, que fica por cima do conteúdo
    const observador = new IntersectionObserver(([entrada]) => this.acoesVisiveis.set(entrada.isIntersecting), {
      rootMargin: '-72px 0px 0px 0px',
    });
    observador.observe(elemento);
    onCleanup(() => observador.disconnect());
  });

  get primeiroNome(): string {
    return this.usuario()?.name.split(' ')[0] ?? '';
  }

  get saudacao(): string {
    const hora = this.hoje.getHours();
    if (hora < 12) return 'Bom dia';
    if (hora < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    // Só mostra o esqueleto no primeiro carregamento; ao atualizar, mantém o painel na tela
    if (!this.analise()) this.estado.set('carregando');

    forkJoin({
      check: this.carteiraService.verificarCarteira(),
      saldo: this.carteiraService.buscarSaldo(),
      analise: this.movimentacaoService.analisarMes(this.hoje.getMonth() + 1, this.hoje.getFullYear()),
    }).subscribe({
      next: ({ check, saldo, analise }) => {
        this.temCarteira.set(check.haveWallet);
        this.saldoCarteira.set(saldo.balance);
        this.analise.set(analise);
        this.estado.set('pronto');
        if (check.haveWallet) {
          this.carregarUltimas();
          this.carregarMesAnterior();
          this.carregarDestaques();
        }
      },
      error: () => this.estado.set('erro'),
    });
  }

  abrirOnboarding(): void {
    this.onboarding.abrir();
  }

  fecharOnboarding(): void {
    this.onboarding.fechar();
  }

  aoCriarCarteira(): void {
    this.onboarding.fechar();
    this.carregar();
  }

  abrirMovimentacao(tipo: TipoMovimentacao): void {
    this.tipoMovimentacao.set(tipo);
  }

  /** Depósito ou retirada registrada: recarrega saldo, totais e últimas movimentações. */
  aoRegistrarMovimentacao(): void {
    this.tipoMovimentacao.set(null);
    this.carregar();
  }

  formatarMoeda = formatarMoeda;
  formatarDataCurta = formatarDataCurta;

  private rankingPorCategoria(tipo: TipoMovimentacao) {
    return (this.analise()?.categoryBreakdown ?? [])
      .filter((item) => item.movementType === tipo)
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, MAX_CATEGORIAS)
      .map((item) => ({
        nome: item.movementCategory.name,
        valor: formatarMoeda(item.totalAmount),
        percentual: Math.round(item.percentage),
      }));
  }

  /** Destaques do mês: busca as maiores movimentações do mês (o backend ordena por valor). */
  private carregarDestaques(): void {
    const inicio = new Date(this.hoje.getFullYear(), this.hoje.getMonth(), 1);
    const fim = new Date(this.hoje.getFullYear(), this.hoje.getMonth() + 1, 0);
    this.movimentacaoService
      .buscarDoPeriodo(inicio, fim, QTD_DESTAQUES, 'movedAmount,desc')
      .pipe(catchError(() => of(null)))
      .subscribe((pagina) => {
        if (!pagina) {
          this.destaques.set(null);
          return;
        }
        const conteudo = pagina.content ?? [];
        this.destaques.set({
          ...encontrarDestaques(conteudo),
          quantidade: pagina.page?.totalElements ?? conteudo.length,
        });
      });
  }

  private carregarMesAnterior(): void {
    // Comparativo é complementar: se falhar, o card só mostra que não há base
    this.movimentacaoService
      .analisarMes(this.mesAnterior.getMonth() + 1, this.mesAnterior.getFullYear())
      .pipe(catchError(() => of(null)))
      .subscribe((analise) => this.analiseAnterior.set(analise));
  }

  private carregarUltimas(): void {
    this.movimentacaoService
      .buscarUltimas(QTD_ULTIMAS)
      .pipe(catchError(() => of(null)))
      .subscribe((movimentacoes) => this.ultimas.set(movimentacoes));
  }
}
