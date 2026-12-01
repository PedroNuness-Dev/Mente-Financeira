import { Component, computed, input } from '@angular/core';

export type VarianteLogo = 'horizontal' | 'vertical' | 'simbolo';

/** Geometria de cada variante, igual aos arquivos de public/marca/ (viewBox e posição do símbolo). */
const VARIANTES: Record<VarianteLogo, { largura: number; altura: number; simbolo: { x: number; y: number; largura: number; altura: number }; alturaPadrao: number; alturaMinima: number }> = {
  simbolo: { largura: 108, altura: 92, simbolo: { x: 0, y: 0, largura: 108, altura: 92 }, alturaPadrao: 32, alturaMinima: 20 },
  horizontal: { largura: 302, altura: 92, simbolo: { x: 4, y: 0, largura: 108, altura: 92 }, alturaPadrao: 40, alturaMinima: 28 },
  vertical: { largura: 427, altura: 251, simbolo: { x: 123.7, y: 0, largura: 180, altura: 153.3 }, alturaPadrao: 120, alturaMinima: 64 },
};

/**
 * Logo do Mente Financeira em SVG embutido: o símbolo (cérebro com a seta de crescimento)
 * e o nome em Manrope 800. As cores vêm dos tokens, então o logo acompanha o tema sozinho.
 * `tamanho` é a altura em px (respeita o mínimo do guia da marca: 28 px no horizontal, 20 px no símbolo).
 * `fundo="escuro"` força as cores da versão escura, para superfícies que são escuras nos dois temas.
 */
@Component({
  selector: 'app-logo',
  templateUrl: './logo-component.html',
  styleUrl: './logo-component.scss',
  host: {
    '[class.logo--fundo-escuro]': "fundo() === 'escuro'",
  },
})
export class LogoComponent {
  readonly variante = input<VarianteLogo>('horizontal');
  readonly tamanho = input<number | null>(null);
  readonly fundo = input<'tema' | 'escuro'>('tema');

  protected readonly geometria = computed(() => VARIANTES[this.variante()]);
  protected readonly viewBox = computed(() => `0 0 ${this.geometria().largura} ${this.geometria().altura}`);
  protected readonly altura = computed(() => {
    const { alturaPadrao, alturaMinima } = this.geometria();
    return Math.max(this.tamanho() ?? alturaPadrao, alturaMinima);
  });
  protected readonly largura = computed(() => {
    const { largura, altura } = this.geometria();
    return Math.round((this.altura() * largura) / altura * 10) / 10;
  });
}
