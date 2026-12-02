import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { map, Observable, switchMap } from 'rxjs';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { CategoriaService } from '../../services/categoria/categoria-service';
import { escolherCategoriaInicial } from '../../utils/categorias';
import { CarteiraResponse } from '../../interfaces/carteira/Carteira';
import { mensagemErroCarteira } from '../../utils/mensagens-erro';
import { centavosParaTexto, extrairCentavos } from '../../utils/moeda';

/** Quando o backend não devolve nenhuma categoria de entrada para o depósito inicial. */
export const ERRO_SEM_CATEGORIA = 'Não encontramos a categoria do depósito inicial. Tente novamente em instantes.';

/** Duração da animação de saída do diálogo (ver .onboarding--fechando no SCSS). */
export const TEMPO_FECHAR_MS = 200;

/** Quanto tempo a comemoração fica na tela antes de o diálogo fechar sozinho. */
export const TEMPO_COMEMORACAO_MS = 1800;

/** Peças de confete da comemoração: ângulo, distância, cor e atraso de cada uma. */
const CORES_CONFETE = ['var(--primary-light)', 'var(--accent-gold)', '#ffffff', 'var(--primary)'];
const CONFETES = Array.from({ length: 18 }, (_, i) => ({
  angulo: (360 / 18) * i + (i % 2 ? 8 : -8),
  distancia: 90 + (i % 3) * 28,
  cor: CORES_CONFETE[i % CORES_CONFETE.length],
  atraso: (i % 4) * 40,
}));

const PASSOS = ['Boas-vindas', 'Como funciona', 'Seu saldo'] as const;

/** Uma dica por passo, mostrada na lateral para ela não ficar vazia. */
const DICAS = [
  { titulo: 'Leva menos de 1 minuto', texto: 'São só três telas. Dá para voltar a qualquer momento.' },
  { titulo: 'Tudo em um lugar só', texto: 'Cada movimentação que você registra já atualiza o saldo e os relatórios.' },
  {
    titulo: 'Não precisa ser exato',
    texto: 'Use o valor aproximado da sua conta hoje, ou comece do zero. As próximas movimentações acertam o resto.',
  },
] as const;

/**
 * Configuração inicial: apresenta o app e cria a carteira com o saldo informado.
 * Usa <dialog> nativo: o navegador cuida do foco preso no diálogo, do Esc
 * e de deixar o resto da página inerte.
 */
@Component({
  selector: 'app-onboarding-component',
  templateUrl: './onboarding-component.html',
  styleUrl: './onboarding-component.scss',
})
export class OnboardingComponent {
  private readonly carteiraService = inject(CarteiraService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly campoSaldo = viewChild<ElementRef<HTMLInputElement>>('campoSaldo');
  private timerFechar: ReturnType<typeof setTimeout> | null = null;

  /** Carteira criada com sucesso. */
  readonly concluido = output<CarteiraResponse>();
  /** Usuário fechou sem concluir. */
  readonly fechado = output<void>();

  readonly passos = PASSOS;
  /** Em reais. O 0 é o "Do zero": começar sem saldo é uma escolha válida, não um erro. */
  readonly sugestoes = [0, 500, 1000, 5000];
  readonly confetes = CONFETES;
  readonly dicas = DICAS;

  readonly passoAtual = signal(0);
  readonly centavos = signal(0);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly fechando = signal(false);
  /** Para que lado o passo novo entra (a animação acompanha o sentido da navegação). */
  readonly direcao = signal<'frente' | 'tras'>('frente');
  /** Carteira criada: mostra a comemoração antes de fechar. */
  readonly comemorando = signal(false);

  readonly ultimoPasso = computed(() => this.passoAtual() === PASSOS.length - 1);
  /** Progresso da linha que liga as etapas, de 0 a 1. */
  readonly progresso = computed(() => this.passoAtual() / (PASSOS.length - 1));
  readonly saldoTexto = computed(() => centavosParaTexto(this.centavos()));
  /** Com zero a carteira nasce sem movimentação; acima disso, o valor vira o depósito inicial. */
  readonly comecaZerada = computed(() => this.centavos() === 0);

  constructor() {
    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      // showModal não existe em ambientes de teste antigos: cai no atributo open
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
    });
    // Ao chegar no passo do saldo, o campo já recebe o foco
    effect(() => this.campoSaldo()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      if (this.timerFechar) clearTimeout(this.timerFechar);
    });
  }

  avancar(): void {
    if (this.ultimoPasso()) return;
    this.direcao.set('frente');
    this.passoAtual.update((p) => p + 1);
  }

  voltar(): void {
    if (this.passoAtual() === 0 || this.enviando()) return;
    this.direcao.set('tras');
    this.passoAtual.update((p) => p - 1);
  }

  /** Máscara de moeda: só dígitos entram, e o valor "cresce" a partir dos centavos. */
  aoDigitarSaldo(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    this.centavos.set(extrairCentavos(campo.value));
    // Reescreve o campo na hora: letras e símbolos nunca chegam a aparecer
    campo.value = this.saldoTexto();
    this.erro.set(null);
  }

  selecionarSugestao(reais: number): void {
    this.centavos.set(reais * 100);
    this.erro.set(null);
  }

  salvar(evento?: Event): void {
    evento?.preventDefault();
    if (this.enviando()) return;

    this.erro.set(null);
    this.enviando.set(true);

    this.criarCarteira(this.centavos() / 100).subscribe({
        next: (carteira) => {
          this.enviando.set(false);
          this.comemorando.set(true);
          this.timerFechar = setTimeout(
            () => this.encerrar(() => this.concluido.emit(carteira)),
            TEMPO_COMEMORACAO_MS,
          );
        },
        error: (erro: unknown) => {
          this.enviando.set(false);
          this.erro.set(erro instanceof HttpErrorResponse ? mensagemErroCarteira(erro) : ERRO_SEM_CATEGORIA);
        },
      });
  }

  fechar(): void {
    // Não fecha no meio do envio: o usuário perderia o retorno da criação da carteira
    if (this.enviando() || this.fechando() || this.comemorando()) return;
    this.encerrar(() => this.fechado.emit());
  }

  /** Esc: o navegador fecharia o <dialog> sozinho; aqui passa pela nossa animação e regras. */
  aoCancelar(evento: Event): void {
    evento.preventDefault();
    this.fechar();
  }

  /** Clique no fundo escurecido (o alvo é o próprio <dialog>, não o conteúdo). */
  aoClicarFundo(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement) this.fechar();
  }

  /**
   * Saldo zero: cria direto, sem categoria (o backend não registra movimentação).
   * Acima de zero: o valor vira um depósito, então busca antes a categoria "Depósito".
   */
  private criarCarteira(saldo: number): Observable<CarteiraResponse> {
    if (saldo === 0) return this.carteiraService.criarCarteira(0);

    return this.categoriaService.listar('ENTRADA').pipe(
      map((categorias) => {
        const categoria = escolherCategoriaInicial(categorias);
        if (!categoria) throw new Error(ERRO_SEM_CATEGORIA);
        return categoria.movementCategoryId;
      }),
      switchMap((categoriaId) => this.carteiraService.criarCarteira(saldo, categoriaId)),
    );
  }

  private encerrar(depois: () => void): void {
    this.fechando.set(true);
    this.timerFechar = setTimeout(depois, TEMPO_FECHAR_MS);
  }
}
