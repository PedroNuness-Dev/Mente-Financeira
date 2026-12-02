import { Component } from '@angular/core';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { RequerCarteiraComponent } from '../requer-carteira-component/requer-carteira-component';

/** Aba Categorias: depende da carteira (sem ela, mostra o aviso do RequerCarteiraComponent). */
@Component({
  selector: 'app-categorias-component',
  imports: [CabecalhoPaginaComponent, RequerCarteiraComponent],
  templateUrl: './categorias-component.html',
  styleUrl: './categorias-component.scss',
})
export class CategoriasComponent {}
