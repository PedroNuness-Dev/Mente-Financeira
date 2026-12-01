import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LogoComponent } from './logo-component';

describe('LogoComponent', () => {
  let fixture: ComponentFixture<LogoComponent>;

  const svg = () => (fixture.nativeElement as HTMLElement).querySelector('svg.logo') as SVGSVGElement;
  const textos = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('text')].map((t) => t.textContent?.trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LogoComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LogoComponent);
  });

  it('é acessível como imagem com o nome da marca', async () => {
    await fixture.whenStable();

    expect(svg().getAttribute('role')).toBe('img');
    expect(svg().getAttribute('aria-label')).toBe('Mente Financeira');
  });

  it('a variante horizontal mostra o nome em duas linhas', async () => {
    await fixture.whenStable();

    expect(svg().getAttribute('viewBox')).toBe('0 0 302 92');
    expect(textos()).toEqual(['Mente', 'Financeira']);
  });

  it('a variante símbolo não tem texto', async () => {
    fixture.componentRef.setInput('variante', 'simbolo');
    await fixture.whenStable();

    expect(svg().getAttribute('viewBox')).toBe('0 0 108 92');
    expect(textos()).toEqual([]);
  });

  it('a variante vertical traz o slogan', async () => {
    fixture.componentRef.setInput('variante', 'vertical');
    await fixture.whenStable();

    expect(textos()).toContain('EDUCAÇÃO & ESTRATÉGIA');
  });

  it('o tamanho define a altura e mantém a proporção, sem passar do mínimo do guia', async () => {
    fixture.componentRef.setInput('tamanho', 46);
    await fixture.whenStable();
    expect(svg().getAttribute('height')).toBe('46');
    expect(svg().getAttribute('width')).toBe('151');

    fixture.componentRef.setInput('tamanho', 10);
    await fixture.whenStable();
    expect(svg().getAttribute('height')).toBe('28');
  });

  it('fundo escuro aplica a classe que força as cores da versão escura', async () => {
    fixture.componentRef.setInput('fundo', 'escuro');
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).classList).toContain('logo--fundo-escuro');
  });
});
