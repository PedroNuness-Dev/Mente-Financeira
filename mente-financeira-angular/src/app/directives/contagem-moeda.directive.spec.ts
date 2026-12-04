import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ContagemMoedaDirective } from './contagem-moeda.directive';

@Component({
  imports: [ContagemMoedaDirective],
  template: `<span [appContagemMoeda]="valor()"></span>`,
})
class HostComponent {
  readonly valor = signal(0);
}

describe('ContagemMoedaDirective', () => {
  // Quadros de animação controlados pelo teste e largura proporcional ao texto (10 px por caractere)
  let quadros: FrameRequestCallback[];
  let agora: number;

  beforeEach(() => {
    quadros = [];
    agora = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => quadros.push(cb));
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    vi.spyOn(performance, 'now').mockImplementation(() => agora);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { width: (this.textContent ?? '').length * 10 } as DOMRect;
    });
  });

  afterEach(() => vi.restoreAllMocks());

  /** Avança o relógio e roda os quadros pendentes. */
  function rodarQuadro(ms: number) {
    agora = ms;
    const pendentes = quadros;
    quadros = [];
    pendentes.forEach((cb) => cb(ms));
  }

  async function criar() {
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement.querySelector('span') as HTMLElement };
  }

  it('usa dígitos de largura fixa', async () => {
    const { el } = await criar();
    expect(el.style.fontVariantNumeric).toBe('tabular-nums');
  });

  it('reserva a largura do valor final durante a contagem e libera no fim', async () => {
    const { fixture, el } = await criar();
    fixture.componentInstance.valor.set(1504);
    await fixture.whenStable();

    // Contando de R$ 0,00 até R$ 1.504,00, o maior extremo é o final
    const final = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(1504);
    expect(el.style.minWidth).toBe(`${final.length * 10}px`);

    rodarQuadro(300);
    expect(el.style.minWidth).toBe(`${final.length * 10}px`);

    rodarQuadro(5000);
    expect(el.textContent).toBe(final);
    expect(el.style.minWidth).toBe('');
  });

  it('ao diminuir, reserva a largura do valor de partida (o maior)', async () => {
    const { fixture, el } = await criar();
    fixture.componentInstance.valor.set(12345.67);
    await fixture.whenStable();
    rodarQuadro(5000);

    fixture.componentInstance.valor.set(5);
    await fixture.whenStable();

    const inicial = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(12345.67);
    expect(el.style.minWidth).toBe(`${inicial.length * 10}px`);
  });
});
