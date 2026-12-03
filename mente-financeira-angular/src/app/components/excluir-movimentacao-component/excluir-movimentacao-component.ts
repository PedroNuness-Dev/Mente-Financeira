import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Movimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { ItemMovimentacaoComponent } from '../item-movimentacao-component/item-movimentacao-component';
import { efeitoExclusao } from '../../utils/historico';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { mensagemErroExclusao } from '../../utils/mensagens-erro';

const TEMPO_FECHAR_MS = 200;

/**
 * Confirmação de exclusão de uma movimentação. Explica o que acontece com o saldo antes de excluir:
 * excluir um depósito tira o valor do saldo; excluir uma retirada devolve o valor (estorno).
 * Faz a requisição (PUT /wallet/rollback/movement/{id}) e avisa a tela quando deu certo.
 */
@Component({
  selector: 'app-excluir-movimentacao',
  imports: [ItemMovimentacaoComponent],
  templateUrl: './excluir-movimentacao-component.html',
  styleUrl: './excluir-movimentacao-component.scss',
})
export class ExcluirMovimentacaoComponent {
  private readonly movimentacaoService = inject(MovimentacaoService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly botaoCancelar = viewChild.required<ElementRef<HTMLButtonElement>>('botaoCancelar');
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly movimentacao = input.required<Movimentacao>();
  /** Saldo atual, para mostrar como ele fica depois (null = desconhecido: só explica a direção). */
  readonly saldoAtual = input<number | null>(null);

  readonly concluido = output<Movimentacao>();
  readonly fechado = output<void>();

  readonly enviando = signal(false);
  readonly fechando = signal(false);
  readonly erro = signal<string | null>(null);

  readonly entrada = computed(() => this.movimentacao().movementType === 'ENTRADA');
  readonly efeito = computed(() => efeitoExclusao(this.movimentacao(), this.saldoAtual()));
  readonly valor = computed(() => formatarMoeda(this.movimentacao().movedAmount));
  readonly saldoNegativo = computed(() => (this.efeito().saldoDepois ?? 0) < 0);
  readonly formatarMoeda = formatarMoeda;

  constructor() {
    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
      // Foco no botão seguro: Enter por engano não apaga nada
      this.botaoCancelar().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
    });
  }

  confirmar(): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.erro.set(null);
    this.movimentacaoService.excluir(this.movimentacao().movementId).subscribe({
      next: () => this.encerrar(() => this.concluido.emit(this.movimentacao())),
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        this.erro.set(mensagemErroExclusao(erro));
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
