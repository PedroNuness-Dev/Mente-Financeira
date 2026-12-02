import { Component, output } from '@angular/core';

/**
 * Convite da home para quem ainda não tem carteira: explica os três passos da configuração
 * e mostra, à direita, uma prévia do que o painel vai exibir (o mascote aponta para o botão).
 */
@Component({
  selector: 'app-convite-carteira',
  templateUrl: './convite-carteira-component.html',
  styleUrl: './convite-carteira-component.scss',
})
export class ConviteCarteiraComponent {
  /** O usuário pediu para configurar a carteira (abre o modal de configuração inicial). */
  readonly configurar = output<void>();

  protected readonly passos = [
    { titulo: 'Conheça as áreas do app', texto: 'Um tour rápido pelo que cada aba faz.' },
    { titulo: 'Informe seu saldo atual', texto: 'Pode começar do zero, se preferir.' },
    { titulo: 'Acompanhe seu mês', texto: 'Entradas, saídas e o resultado aparecem aqui.' },
  ];
}
