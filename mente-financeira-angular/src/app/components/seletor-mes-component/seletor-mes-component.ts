import { Component, input, output } from '@angular/core';

/**
 * Setas para trocar de mês, com o nome do mês no meio e o atalho "Voltar para este mês".
 * Só mostra e avisa: quem usa decide os limites (podeVoltar/podeAvancar) e muda o mês.
 */
@Component({
  selector: 'app-seletor-mes',
  templateUrl: './seletor-mes-component.html',
  styleUrl: './seletor-mes-component.scss',
})
export class SeletorMesComponent {
  /** "Dezembro de 2026". */
  readonly nome = input.required<string>();
  readonly ehAtual = input(true);
  readonly podeVoltar = input(true);
  readonly podeAvancar = input(false);

  /** -1 = mês anterior, 1 = próximo mês. */
  readonly passo = output<number>();
  /** Pediu para voltar ao mês atual. */
  readonly atual = output<void>();
}
