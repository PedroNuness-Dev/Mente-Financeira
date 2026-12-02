import { Component } from '@angular/core';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { RequerCarteiraComponent } from '../requer-carteira-component/requer-carteira-component';

/** Aba Relatórios: depende da carteira (sem ela, mostra o aviso do RequerCarteiraComponent). */
@Component({
  selector: 'app-relatorios-component',
  imports: [CabecalhoPaginaComponent, RequerCarteiraComponent],
  templateUrl: './relatorios-component.html',
  styleUrl: './relatorios-component.scss',
})
export class RelatoriosComponent {}
