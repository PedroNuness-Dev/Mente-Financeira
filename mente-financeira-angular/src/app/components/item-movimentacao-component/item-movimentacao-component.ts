import { Component, computed, input, output } from '@angular/core';
import { Movimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { iconeCategoria } from '../../utils/icones-categoria';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { formatarDiaMes, formatarHora } from '../../utils/formatar-data';

/** O que aparece ao lado do tipo: só a hora (listas agrupadas por dia) ou o dia e o mês. */
export type QuandoMovimentacao = 'hora' | 'data';

/**
 * Uma linha de movimentação, usada na visão geral e na aba Movimentações.
 * O ícone é o da categoria; a cor (verde no depósito, dourado na retirada) e a palavra
 * "Depósito"/"Retirada" dizem o tipo. Uso: <li app-item-movimentacao [movimentacao]="mov">.
 */
@Component({
  selector: 'li[app-item-movimentacao]',
  templateUrl: './item-movimentacao-component.html',
  styleUrl: './item-movimentacao-component.scss',
  host: {
    class: 'item',
    '[class.item--entrada]': 'entrada()',
    '[class.item--removivel]': 'removivel()',
  },
})
export class ItemMovimentacaoComponent {
  readonly movimentacao = input.required<Movimentacao>();
  readonly quando = input<QuandoMovimentacao>('data');
  /** Mostra o botão de excluir (a tela decide o que fazer com o pedido). */
  readonly removivel = input(false);

  readonly excluir = output<Movimentacao>();

  readonly entrada = computed(() => this.movimentacao().movementType === 'ENTRADA');
  readonly tipo = computed(() => (this.entrada() ? 'Depósito' : 'Retirada'));
  readonly categoria = computed(() => this.movimentacao().movementCategory.name);
  readonly icone = computed(() => iconeCategoria(this.categoria()));
  readonly descricao = computed(() => this.movimentacao().description?.trim() || null);
  readonly valor = computed(() => `${this.entrada() ? '+' : '−'} ${formatarMoeda(this.movimentacao().movedAmount)}`);
  readonly momento = computed(() => {
    const data = this.movimentacao().executionDate;
    return this.quando() === 'hora' ? formatarHora(data) : formatarDiaMes(data);
  });
  /** Nome completo para o leitor de tela: "Excluir retirada de R$ 50,00 em Mercado". */
  readonly rotuloExcluir = computed(
    () => `Excluir ${this.tipo().toLowerCase()} de ${formatarMoeda(this.movimentacao().movedAmount)} em ${this.categoria()}`,
  );
}
