import { Component, input } from '@angular/core';

/**
 * Cabeçalho padrão das abas do app (o mesmo ritmo da visão geral):
 * rótulo pequeno, título e uma linha dizendo para que a aba serve.
 * Ações da página (botões) entram pelo slot de conteúdo, à direita.
 */
@Component({
  selector: 'app-cabecalho-pagina',
  templateUrl: './cabecalho-pagina-component.html',
  styleUrl: './cabecalho-pagina-component.scss',
})
export class CabecalhoPaginaComponent {
  readonly rotulo = input.required<string>();
  readonly titulo = input.required<string>();
  readonly descricao = input<string>('');
}
