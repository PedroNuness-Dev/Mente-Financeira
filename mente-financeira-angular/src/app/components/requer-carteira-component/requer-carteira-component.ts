import { Component, contentChild, inject, input, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { OnboardingService } from '../../services/onboarding/onboarding-service';

/** Esboço desfocado que aparece atrás do aviso, com o formato do conteúdo da aba. */
export type PreviaBloqueio = 'lista' | 'grade' | 'grafico';

/**
 * Portão das abas que dependem da carteira (Movimentações, Categorias, Relatórios).
 * - Sem carteira: um aviso explicando que a aba fica disponível depois da configuração,
 *   com o atalho para abrir o modal de configuração inicial.
 * - Com carteira: renderiza o conteúdo da aba, passado como <ng-template>. Assim a tela de
 *   verdade só é criada (e só faz requisições) quando a carteira existe.
 *
 * Uso:
 *   <app-requer-carteira area="Movimentações" descricao="..." previa="lista">
 *     <ng-template> ...conteúdo da aba... </ng-template>
 *   </app-requer-carteira>
 */
@Component({
  selector: 'app-requer-carteira',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './requer-carteira-component.html',
  styleUrl: './requer-carteira-component.scss',
})
export class RequerCarteiraComponent {
  private readonly carteira = inject(CarteiraService);
  private readonly onboarding = inject(OnboardingService);
  private readonly router = inject(Router);

  /** Nome da aba, como aparece na navegação. */
  readonly area = input.required<string>();
  /** O que a aba mostra, numa frase (entra no aviso). */
  readonly descricao = input.required<string>();
  readonly previa = input<PreviaBloqueio>('lista');

  protected readonly conteudo = contentChild(TemplateRef);
  protected readonly temCarteira = this.carteira.temCarteira;
  protected readonly falhou = this.carteira.falhouVerificacao;

  constructor() {
    this.carteira.garantirVerificacao();
  }

  protected tentarDeNovo(): void {
    this.carteira.garantirVerificacao();
  }

  /** Abre o modal de configuração inicial, que mora na visão geral. */
  protected configurar(): void {
    this.onboarding.abrir();
    this.router.navigate(['/home']);
  }
}
