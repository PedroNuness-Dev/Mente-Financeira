import { Component } from '@angular/core';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';

/** Aba Ajustes: perfil e preferências. Não depende da carteira, então fica sempre disponível. */
@Component({
  selector: 'app-configuracoes-component',
  imports: [CabecalhoPaginaComponent],
  templateUrl: './configuracoes-component.html',
  styleUrl: './configuracoes-component.scss',
})
export class ConfiguracoesComponent {}
