import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { CategoriaService } from '../../services/categoria/categoria-service';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { CarteiraResponse } from '../../interfaces/carteira/Carteira';
import { TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { iconeCategoria } from '../../utils/icones-categoria';
import { normalizarTexto } from '../../utils/texto';
import { centavosParaTexto, extrairCentavos, MAX_CENTAVOS } from '../../utils/moeda';
import { mensagemErroMovimentacao } from '../../utils/mensagens-erro';
import { formatarMoeda } from '../../utils/formatar-moeda';

/**
 * O backend exige pelo menos R$ 0,01 (@DecimalMin("0.01")). A descrição é opcional (pode ir null),
 * mas tem no máximo 255 caracteres.
 */
export const VALOR_MINIMO_CENTAVOS = 1;
export const MAX_DESCRICAO = 255;
const TEMPO_FECHAR_MS = 200;

/**
 * Diálogo de depósito (PUT /wallet/deposit) ou de retirada (PUT /wallet/withdraw).
 * O tipo é fixo por abertura: cada botão da tela abre o seu diálogo.
 * Usa <dialog> nativo, como o onboarding.
 */
@Component({
  selector: 'app-nova-movimentacao-component',
  imports: [ReactiveFormsModule],
  templateUrl: './nova-movimentacao-component.html',
  styleUrl: './nova-movimentacao-component.scss',
})
export class NovaMovimentacaoComponent {
  private readonly carteiraService = inject(CarteiraService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly campoValor = viewChild.required<ElementRef<HTMLInputElement>>('campoValor');
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** ENTRADA = depósito, RETIRADA = retirada. */
  readonly tipo = input.required<TipoMovimentacao>();
  /** Saldo atual, para avisar quando uma retirada deixaria a carteira negativa. */
  readonly saldoAtual = input<number | null>(null);

  readonly concluido = output<CarteiraResponse>();
  readonly fechado = output<void>();

  readonly centavos = signal(0);
  readonly enviando = signal(false);
  readonly tentouSalvar = signal(false);
  readonly erro = signal<string | null>(null);
  readonly fechando = signal(false);
  readonly busca = signal('');

  readonly form = new FormGroup({
    /** Id da categoria escolhida (GET /api/movements/categories). */
    categoria: new FormControl<number | null>(null, { validators: [Validators.required] }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(MAX_DESCRICAO)],
    }),
  });

  readonly maxDescricao = MAX_DESCRICAO;
  /** Atalhos que somam ao valor digitado (em reais). */
  readonly atalhos = [10, 50, 100, 500];

  /** Categorias do tipo do diálogo, vindas do backend (as que valem para os dois tipos também). */
  readonly listaCategorias = signal<Categoria[]>([]);
  readonly estadoCategorias = signal<'carregando' | 'pronto' | 'erro'>('carregando');

  private readonly categoriaAtual = toSignal(this.form.controls.categoria.valueChanges, { initialValue: null });
  private readonly descricaoAtual = toSignal(this.form.controls.descricao.valueChanges, { initialValue: '' });
  readonly tamanhoDescricao = computed(() => this.descricaoAtual().length);
  /** Exemplo usado no placeholder e na dica da descrição. */
  readonly exemploDescricao = computed(() => (this.entrada() ? 'salário de novembro' : 'compras da semana'));
  /**
   * Dica que incentiva a descrever a movimentação (some quando há texto). Não bloqueia o envio:
   * a descrição é opcional no backend, mas sem ela o histórico fica difícil de entender depois.
   */
  readonly dicaDescricao = computed(() => {
    if (this.descricaoAtual().trim()) return null;
    const categoria = this.categoriaSelecionada()?.rotulo;
    if (categoria) return `“${categoria} · ${this.exemploDescricao()}” diz bem mais, lá na frente, do que só “${categoria}”.`;
    return `Opcional, mas ajuda muito: daqui a uns meses ela lembra você do que foi ${this.entrada() ? 'este depósito' : 'esta retirada'}.`;
  });
  readonly categoriaSelecionada = computed(() => this.categorias().find((c) => c.valor === this.categoriaAtual()) ?? null);
  /** Muda a cada alteração do valor, para a animação de "pulso" tocar de novo. */
  readonly pulsos = signal(0);
  readonly entrada = computed(() => this.tipo() === 'ENTRADA');
  readonly categorias = computed(() =>
    this.listaCategorias().map((c) => ({ valor: c.movementCategoryId, rotulo: c.name, icone: iconeCategoria(c.name) })),
  );
  readonly categoriasFiltradas = computed(() => {
    const termo = normalizarTexto(this.busca());
    return termo ? this.categorias().filter((c) => normalizarTexto(c.rotulo).includes(termo)) : this.categorias();
  });
  readonly valorTexto = computed(() => centavosParaTexto(this.centavos()));
  readonly valorValido = computed(() => this.centavos() >= VALOR_MINIMO_CENTAVOS);
  readonly mostrarErroValor = computed(() => this.tentouSalvar() && !this.valorValido());

  /** Saldo depois da movimentação (null quando não sabemos o saldo atual). */
  readonly saldoDepois = computed(() => {
    const saldo = this.saldoAtual();
    if (saldo === null) return null;
    const valor = this.centavos() / 100;
    return this.entrada() ? saldo + valor : saldo - valor;
  });

  /** Saldo depois da retirada, quando ficaria negativo (o aviso não bloqueia o envio). */
  readonly saldoNegativo = computed(() => {
    const depois = this.saldoDepois();
    if (this.entrada() || depois === null || !this.valorValido()) return null;
    return depois < 0 ? formatarMoeda(depois) : null;
  });

  readonly formatarMoeda = formatarMoeda;

  constructor() {
    // O tipo é um input: só dá para buscar as categorias quando ele já chegou
    effect(() => {
      const tipo = this.tipo();
      untracked(() => this.carregarCategorias(tipo));
    });
    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
      this.campoValor().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
    });
  }

  /** Busca as categorias do tipo (também usado pelo botão "Tentar de novo"). */
  carregarCategorias(tipo: TipoMovimentacao = this.tipo()): void {
    this.estadoCategorias.set('carregando');
    this.categoriaService.listar(tipo).subscribe({
      next: (lista) => {
        this.listaCategorias.set(lista);
        this.estadoCategorias.set('pronto');
      },
      error: () => this.estadoCategorias.set('erro'),
    });
  }

  aoBuscar(evento: Event): void {
    this.busca.set((evento.target as HTMLInputElement).value);
  }

  aoDigitarValor(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    this.centavos.set(extrairCentavos(campo.value));
    campo.value = this.valorTexto();
    this.erro.set(null);
  }

  /** Soma um atalho ao valor atual (respeitando o máximo aceito). */
  somar(reais: number): void {
    if (this.enviando()) return;
    this.centavos.update((c) => Math.min(c + reais * 100, MAX_CENTAVOS));
    this.pulsos.update((n) => n + 1);
    this.erro.set(null);
  }

  zerar(): void {
    if (this.enviando()) return;
    this.centavos.set(0);
    this.campoValor().nativeElement.focus();
  }

  /** Os erros dos campos só aparecem depois da primeira tentativa de registrar. */
  campoInvalido(nome: 'categoria'): boolean {
    return this.tentouSalvar() && this.form.controls[nome].invalid;
  }

  salvar(evento?: Event): void {
    evento?.preventDefault();
    if (this.enviando()) return;

    this.tentouSalvar.set(true);
    this.erro.set(null);
    if (!this.valorValido() || this.form.invalid) return;

    const valor = this.centavos() / 100;
    const { categoria, descricao } = this.form.getRawValue();
    // Descrição em branco vai como null, para o banco não guardar textos vazios
    const base = { movementCategory: categoria!, description: descricao.trim() || null };
    const requisicao: Observable<CarteiraResponse> = this.entrada()
      ? this.carteiraService.depositar({ depositAmount: valor, ...base })
      : this.carteiraService.retirar({ withdrawalAmount: valor, ...base });

    this.enviando.set(true);
    this.form.disable();
    requisicao.subscribe({
      next: (resposta) => {
        this.enviando.set(false);
        this.encerrar(() => this.concluido.emit(resposta));
      },
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        this.form.enable();
        this.erro.set(mensagemErroMovimentacao(erro));
      },
    });
  }

  fechar(): void {
    if (this.enviando() || this.fechando()) return;
    this.encerrar(() => this.fechado.emit());
  }

  aoCancelar(evento: Event): void {
    evento.preventDefault();
    this.fechar();
  }

  aoClicarFundo(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement) this.fechar();
  }

  private encerrar(depois: () => void): void {
    this.fechando.set(true);
    this.timer = setTimeout(depois, TEMPO_FECHAR_MS);
  }
}
