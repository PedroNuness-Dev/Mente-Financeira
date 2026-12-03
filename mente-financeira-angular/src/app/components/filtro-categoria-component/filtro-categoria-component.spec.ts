import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FiltroCategoriaComponent } from './filtro-categoria-component';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { CategoriasDoFiltro } from '../../utils/historico';

const SALARIO: Categoria = { movementCategoryId: 1, name: 'Salário', movementType: 'ENTRADA' };
const MERCADO: Categoria = { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' };
const SAUDE: Categoria = { movementCategoryId: 9, name: 'Saúde', movementType: 'RETIRADA' };
const OUTROS: Categoria = { movementCategoryId: 16, name: 'Outros', movementType: null };
const CATEGORIAS: CategoriasDoFiltro = { deposito: [SALARIO], retirada: [MERCADO, SAUDE], ambos: [OUTROS] };

describe('FiltroCategoriaComponent', () => {
  let fixture: ComponentFixture<FiltroCategoriaComponent>;
  let component: FiltroCategoriaComponent;
  const el = () => fixture.nativeElement as HTMLElement;
  const nomes = () => Array.from(el().querySelectorAll('.opcao__nome')).map((n) => n.textContent);

  beforeEach(async () => {
    fixture = TestBed.createComponent(FiltroCategoriaComponent);
    fixture.componentRef.setInput('categorias', CATEGORIAS);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('mostra "Todas" fechado e abre o painel com as categorias agrupadas por tipo', async () => {
    expect(el().querySelector('.gatilho__valor')?.textContent).toBe('Todas');
    expect(el().querySelector('.painel')).toBeNull();

    component.alternar();
    await fixture.whenStable();

    const grupos = Array.from(el().querySelectorAll('.grupo__titulo')).map((t) => t.textContent);
    expect(grupos).toEqual(['Depósitos', 'Retiradas', 'Depósitos e retiradas']);
    expect(nomes()).toEqual(['Salário', 'Mercado', 'Saúde', 'Outros']);
  });

  it('com um tipo escolhido, mostra só as categorias dele e as que valem para os dois', async () => {
    fixture.componentRef.setInput('tipo', 'RETIRADA');
    component.alternar();
    await fixture.whenStable();

    expect(nomes()).toEqual(['Mercado', 'Saúde', 'Outros']);
  });

  it('busca pelo nome ignorando acentos', async () => {
    component.alternar();
    component.busca.set('saude');
    await fixture.whenStable();

    expect(nomes()).toEqual(['Saúde']);
    expect(el().querySelector('.todas')).toBeNull();
  });

  it('escolher uma categoria avisa a tela e fecha o painel', async () => {
    const escolher = vi.fn();
    component.escolher.subscribe(escolher);
    component.alternar();
    await fixture.whenStable();

    (el().querySelectorAll<HTMLButtonElement>('.opcao')[1]).click();

    expect(escolher).toHaveBeenCalledWith(MERCADO);
    expect(component.aberto()).toBe(false);
  });

  it('mostra o nome da categoria escolhida e permite voltar para todas', async () => {
    fixture.componentRef.setInput('selecionada', MERCADO);
    const escolher = vi.fn();
    component.escolher.subscribe(escolher);
    await fixture.whenStable();
    expect(el().querySelector('.gatilho__valor')?.textContent).toBe('Mercado');

    component.alternar();
    await fixture.whenStable();
    el().querySelector<HTMLButtonElement>('.todas')!.click();

    expect(escolher).toHaveBeenCalledWith(null);
  });

  it('fecha ao clicar fora', () => {
    component.alternar();
    component.aoClicarFora({ target: document.body } as unknown as PointerEvent);

    expect(component.aberto()).toBe(false);
  });
});
