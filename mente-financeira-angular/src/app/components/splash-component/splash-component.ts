import { afterRenderEffect, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { PecaSplash, SplashService, TEMPO_MINIMO_MS } from '../../services/splash/splash-service';

/**
 * Tela de transição ao entrar no app: ondas nas cores da marca cobrem a tela
 * a partir do botão clicado e a cena do hero (mascote + cards de status) "voa"
 * até o centro, maior (no mobile, sem hero, surge com um pop). Abaixo entram a
 * saudação, a frase e uma barra de progresso enquanto o painel carrega.
 * Fica no App (fora do router-outlet), por isso sobrevive à troca de rota.
 */
@Component({
  selector: 'app-splash',
  templateUrl: './splash-component.html',
  styleUrl: './splash-component.scss',
})
export class SplashComponent {
  private readonly splash = inject(SplashService);
  private readonly document = inject(DOCUMENT);

  protected readonly config = this.splash.config;
  private readonly mascote = viewChild<ElementRef<HTMLImageElement>>('mascote');
  private readonly fundo = viewChild<ElementRef<HTMLElement>>('fundo');
  private readonly saldo = viewChild<ElementRef<HTMLElement>>('saldo');
  private readonly meta = viewChild<ElementRef<HTMLElement>>('meta');
  private ultimoAnimado: HTMLElement | null = null;

  /** Variáveis CSS: origem das ondas, raio que cobre a tela e duração da barra de progresso. */
  protected readonly estiloSplash = computed(() => {
    const view = this.document.defaultView;
    const largura = view?.innerWidth ?? 0;
    const altura = view?.innerHeight ?? 0;
    const { x, y } = this.config()?.origem ?? { x: largura / 2, y: altura / 2 };
    const raio = Math.hypot(Math.max(x, largura - x), Math.max(y, altura - y));
    return {
      '--x': `${x}px`,
      '--y': `${y}px`,
      '--raio': `${Math.ceil(raio)}px`,
      '--tempo-minimo': `${TEMPO_MINIMO_MS}ms`,
    };
  });

  /** Sem mascote de origem visível (mobile), a cena entra com pop em vez de voar. */
  protected readonly voa = computed(() => !!this.config() && !!this.splash.posicaoOrigem('mascote'));

  constructor() {
    afterRenderEffect(() => {
      const img = this.mascote()?.nativeElement;
      if (!img || img === this.ultimoAnimado) return;
      this.ultimoAnimado = img;

      // A mancha vai junto com o mascote e os cards partem um pouco depois: a cena se recompõe em cascata
      const fundo = this.fundo()?.nativeElement;
      if (fundo) this.voarDaOrigem('fundo', fundo, 0);
      this.voarDaOrigem('mascote', img, 0);
      const saldo = this.saldo()?.nativeElement;
      const meta = this.meta()?.nativeElement;
      if (saldo) this.voarDaOrigem('saldo', saldo, 70);
      if (meta) this.voarDaOrigem('meta', meta, 140);
    });
  }

  /** FLIP: parte da posição/tamanho da peça no hero e anima até a posição final na splash. */
  private voarDaOrigem(peca: PecaSplash, elemento: HTMLElement, atraso: number): void {
    const origem = this.splash.posicaoOrigem(peca);
    const reduzirMovimento = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!origem || reduzirMovimento || typeof elemento.animate !== 'function') return;

    const destino = elemento.getBoundingClientRect();
    if (!destino.width) return;

    const dx = origem.left + origem.width / 2 - (destino.left + destino.width / 2);
    const dy = origem.top + origem.height / 2 - (destino.top + destino.height / 2);
    const escala = origem.width / destino.width;

    // Aparece em 120ms exatamente sobre a peça original, que some aos 150ms
    // (ver auth-hero-component.scss): a troca entre as duas não é percebida
    elemento.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear', fill: 'backwards' });
    elemento.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${escala})` }, { transform: 'none' }],
      { duration: 1100, delay: atraso, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'backwards' },
    );
  }
}
