import { Component, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';
import { CategoriasDoFiltro } from '../../utils/historico';
import { iconeCategoria } from '../../utils/icones-categoria';
import { normalizarTexto } from '../../utils/texto';

type Grupo = 'deposito' | 'retirada' | 'ambos';

const ROTULOS: Record<Grupo, string> = {
  deposito: 'Depósitos',
  retirada: 'Retiradas',
  ambos: 'Depósitos e retiradas',
};

/**
 * Filtro de categoria da aba Movimentações: um botão que abre um painel com busca e as categorias
 * em cartões com ícone, agrupadas pelo tipo em que podem ser usadas (no celular, uma folha que sobe
 * da base). Com um tipo escolhido, mostra só as categorias que valem para ele.
 */
@Component({
  selector: 'app-filtro-categoria',
  templateUrl: './filtro-categoria-component.html',
  styleUrl: './filtro-categoria-component.scss',
  host: {
    '(document:pointerdown)': 'aoClicarFora($event)',
    '(keydown.escape)': 'fechar(true)',
  },
})
export class FiltroCategoriaComponent {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly gatilho = viewChild.required<ElementRef<HTMLButtonElement>>('gatilho');
  private readonly campoBusca = viewChild<ElementRef<HTMLInputElement>>('campoBusca');

  readonly categorias = input.required<CategoriasDoFiltro>();
  readonly selecionada = input<Categoria | null>(null);
  /** Tipo escolhido no filtro ao lado: limita as categorias às que valem para ele. */
  readonly tipo = input<TipoMovimentacao | null>(null);

  /** null = todas as categorias. */
  readonly escolher = output<Categoria | null>();

  readonly aberto = signal(false);
  readonly busca = signal('');

  readonly iconeSelecionada = computed(() => {
    const categoria = this.selecionada();
    return categoria ? iconeCategoria(categoria.name) : null;
  });

  /** Grupos visíveis (pelo tipo e pela busca), já com o ícone de cada categoria. */
  readonly grupos = computed(() => {
    const tipo = this.tipo();
    const termo = normalizarTexto(this.busca());
    const lista = this.categorias();
    const chaves: Grupo[] =
      tipo === 'ENTRADA' ? ['deposito', 'ambos'] : tipo === 'RETIRADA' ? ['retirada', 'ambos'] : ['deposito', 'retirada', 'ambos'];
    return chaves
      .map((chave) => ({
        chave,
        rotulo: ROTULOS[chave],
        itens: lista[chave]
          .filter((c) => !termo || normalizarTexto(c.name).includes(termo))
          .map((c) => ({ categoria: c, icone: iconeCategoria(c.name) })),
      }))
      .filter((grupo) => grupo.itens.length > 0);
  });

  alternar(): void {
    if (this.aberto()) {
      this.fechar();
      return;
    }
    this.busca.set('');
    this.aberto.set(true);
    // No toque, focar a busca abriria o teclado por cima da lista
    if (typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches) {
      setTimeout(() => this.campoBusca()?.nativeElement.focus());
    }
  }

  fechar(devolverFoco = false): void {
    if (!this.aberto()) return;
    this.aberto.set(false);
    if (devolverFoco) this.gatilho().nativeElement.focus();
  }

  selecionar(categoria: Categoria | null): void {
    this.escolher.emit(categoria);
    this.fechar(true);
  }

  aoBuscar(evento: Event): void {
    this.busca.set((evento.target as HTMLInputElement).value);
  }

  aoClicarFora(evento: PointerEvent): void {
    if (this.aberto() && !this.host.contains(evento.target as Node)) this.fechar();
  }
}
