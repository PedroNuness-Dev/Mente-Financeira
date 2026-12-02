import { Component } from '@angular/core';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { RequerCarteiraComponent } from '../requer-carteira-component/requer-carteira-component';

/** Aba Movimentações: depende da carteira (sem ela, mostra o aviso do RequerCarteiraComponent). */
@Component({
  selector: 'app-movimentacoes-component',
  imports: [CabecalhoPaginaComponent, RequerCarteiraComponent],
  templateUrl: './movimentacoes-component.html',
  styleUrl: './movimentacoes-component.scss',
})
export class MovimentacoesComponent {}
