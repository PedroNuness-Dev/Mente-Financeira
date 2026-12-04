import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, effect, ElementRef, inject, input } from '@angular/core';
import { formatarMoeda } from '../utils/formatar-moeda';

const DURACAO_MS = 900;

/**
 * Exibe um valor em reais e, quando ele muda, "conta" do valor anterior até o novo.
 * Uso: <strong [appContagemMoeda]="saldo()"></strong>
 * Sem animação quando o usuário pede movimento reduzido (ou fora do navegador).
 *
 * A largura não pode variar durante a contagem: senão o texto ao lado do valor quebra e
 * desquebra de linha a cada quadro e a tela treme. Por isso os dígitos têm largura fixa
 * (tabular-nums) e, enquanto conta, o elemento reserva a largura do maior dos dois valores.
 */
@Directive({
  selector: '[appContagemMoeda]',
})
export class ContagemMoedaDirective {
  readonly valor = input.required<number>({ alias: 'appContagemMoeda' });

  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  private exibido = 0;
  private quadro: number | null = null;

  constructor() {
    this.elemento.style.fontVariantNumeric = 'tabular-nums';
    effect(() => this.animarAte(this.valor()));
    inject(DestroyRef).onDestroy(() => this.cancelar());
  }

  private animarAte(destino: number): void {
    this.cancelar();
    const view = this.view;
    const semAnimacao =
      !view ||
      typeof view.requestAnimationFrame !== 'function' ||
      view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (semAnimacao || destino === this.exibido) {
      this.mostrar(destino);
      return;
    }

    const origem = this.exibido;
    this.reservarLargura(origem, destino);
    const inicio = view.performance.now();
    const passo = (agora: number) => {
      const t = Math.min(Math.max((agora - inicio) / DURACAO_MS, 0), 1);
      const suavizado = 1 - Math.pow(1 - t, 4); // ease-out
      this.mostrar(t === 1 ? destino : origem + (destino - origem) * suavizado);
      if (t < 1) {
        this.quadro = view.requestAnimationFrame(passo);
      } else {
        this.quadro = null;
        this.liberarLargura();
      }
    };
    this.quadro = view.requestAnimationFrame(passo);
  }

  /**
   * Mede os dois extremos da contagem e trava a largura no maior deles. Os valores do meio
   * nunca têm mais dígitos que os extremos, então cabem na reserva.
   */
  private reservarLargura(origem: number, destino: number): void {
    const el = this.elemento;
    el.style.minWidth = '';
    // min-width não vale para elemento inline
    if (this.view?.getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
    const larguraDe = (valor: number) => {
      el.textContent = formatarMoeda(valor);
      return el.getBoundingClientRect().width;
    };
    const largura = Math.max(larguraDe(origem), larguraDe(destino));
    el.textContent = formatarMoeda(origem);
    if (largura > 0) el.style.minWidth = `${Math.ceil(largura)}px`;
  }

  /** No fim a reserva sai: o texto final já está no lugar, então nada muda de linha. */
  private liberarLargura(): void {
    this.elemento.style.minWidth = '';
  }

  private mostrar(valor: number): void {
    this.exibido = valor;
    this.elemento.textContent = formatarMoeda(valor);
  }

  private cancelar(): void {
    if (this.quadro !== null) this.view?.cancelAnimationFrame(this.quadro);
    this.quadro = null;
    this.liberarLargura();
  }
}
