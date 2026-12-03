import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { NovaMovimentacaoComponent } from './nova-movimentacao-component';
import { Categoria } from '../../interfaces/movimentacao/Categoria';
import { TipoMovimentacao } from '../../interfaces/movimentacao/Movimentacao';

const API = 'http://localhost:8080/api/user/wallet';
const API_CATEGORIAS = 'http://localhost:8080/api/movements/categories';

/** Como o backend devolve: as do tipo mais as que valem para os dois (movementType null). */
const CATEGORIAS: Record<TipoMovimentacao, Categoria[]> = {
  ENTRADA: [
    { movementCategoryId: 3, name: 'Depósito', movementType: 'ENTRADA' },
    { movementCategoryId: 16, name: 'Presentes', movementType: null },
    { movementCategoryId: 1, name: 'Salário', movementType: 'ENTRADA' },
  ],
  RETIRADA: [
    { movementCategoryId: 5, name: 'Mercado', movementType: 'RETIRADA' },
    { movementCategoryId: 16, name: 'Presentes', movementType: null },
    { movementCategoryId: 9, name: 'Saúde', movementType: 'RETIRADA' },
  ],
};

describe('NovaMovimentacaoComponent', () => {
  let fixture: ComponentFixture<NovaMovimentacaoComponent>;
  let component: NovaMovimentacaoComponent;
  let httpMock: HttpTestingController;

  const pedidoCategorias = (tipo: TipoMovimentacao) =>
    httpMock.expectOne((req) => req.url === API_CATEGORIAS && req.params.get('type') === tipo);

  /** Cria o diálogo e responde a busca de categorias (a menos que o teste queira controlar isso). */
  async function criar(tipo: TipoMovimentacao, saldo: number | null = null, responderCategorias = true) {
    fixture = TestBed.createComponent(NovaMovimentacaoComponent);
    fixture.componentRef.setInput('tipo', tipo);
    fixture.componentRef.setInput('saldoAtual', saldo);
    component = fixture.componentInstance;
    await fixture.whenStable();
    if (responderCategorias) pedidoCategorias(tipo).flush(CATEGORIAS[tipo]);
  }

  function preencher(centavos: number, categoria: number, descricao: string) {
    component.centavos.set(centavos);
    component.form.setValue({ categoria, descricao });
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NovaMovimentacaoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  it('abre fixo no tipo informado', async () => {
    await criar('ENTRADA');
    expect(component.entrada()).toBe(true);
  });

  it('busca as categorias do tipo no backend e monta nome e ícone', async () => {
    await criar('ENTRADA');

    expect(component.estadoCategorias()).toBe('pronto');
    expect(component.categorias().map((c) => c.rotulo)).toEqual(['Depósito', 'Presentes', 'Salário']);
    expect(component.categorias()[0].icone.length).toBeGreaterThan(0);
  });

  it('mostra o erro das categorias e permite tentar de novo', async () => {
    await criar('RETIRADA', null, false);
    pedidoCategorias('RETIRADA').flush(null, { status: 500, statusText: 'Server Error' });
    expect(component.estadoCategorias()).toBe('erro');

    component.carregarCategorias();
    pedidoCategorias('RETIRADA').flush(CATEGORIAS.RETIRADA);
    expect(component.estadoCategorias()).toBe('pronto');
    expect(component.categorias()).toHaveLength(3);
  });

  it('envia o depósito com o id da categoria, o valor em reais e a descrição sem espaços nas pontas', async () => {
    await criar('ENTRADA');
    preencher(150050, 1, '  salário  ');
    component.salvar();

    const req = httpMock.expectOne(`${API}/deposit`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ depositAmount: 1500.5, movementCategory: 1, description: 'salário' });
  });

  it('envia a retirada para /withdraw e avisa o pai ao concluir', async () => {
    await criar('RETIRADA', 1000);
    vi.useFakeTimers();
    const concluido = vi.fn();
    component.concluido.subscribe(concluido);
    preencher(2000, 5, 'feira');
    component.salvar();

    const req = httpMock.expectOne(`${API}/withdraw`);
    expect(req.request.body).toEqual({ withdrawalAmount: 20, movementCategory: 5, description: 'feira' });
    req.flush({ id: 1, balance: 980, creationDate: '2026-12-01T10:00:00', updateDate: '2026-12-01T10:05:00' });
    vi.runAllTimers();
    expect(concluido).toHaveBeenCalled();
  });

  it('aceita a partir de R$ 0,01, como o backend', async () => {
    await criar('ENTRADA');
    preencher(1, 3, 'troco');
    component.salvar();

    expect(httpMock.expectOne(`${API}/deposit`).request.body.depositAmount).toBe(0.01);
  });

  it('não envia com valor zero ou sem categoria', async () => {
    await criar('RETIRADA');
    preencher(0, 5, 'feira');
    component.salvar();
    expect(component.mostrarErroValor()).toBe(true);

    component.centavos.set(500);
    component.form.setValue({ categoria: null, descricao: 'feira' });
    component.salvar();

    httpMock.expectNone(`${API}/withdraw`);
    expect(component.campoInvalido('categoria')).toBe(true);
  });

  it('a descrição é opcional: em branco vai como null', async () => {
    await criar('RETIRADA');
    preencher(500, 5, '   ');
    component.salvar();

    const req = httpMock.expectOne(`${API}/withdraw`);
    expect(req.request.body).toEqual({ withdrawalAmount: 5, movementCategory: 5, description: null });
    req.flush({ id: 1, balance: 95, creationDate: '', updateDate: '' });
  });

  it('mostra a dica de descrever só enquanto a descrição está vazia, citando a categoria', async () => {
    await criar('RETIRADA');
    expect(component.dicaDescricao()).toContain('esta retirada');

    component.form.controls.categoria.setValue(5);
    expect(component.dicaDescricao()).toContain('“Mercado · compras da semana”');

    component.form.controls.descricao.setValue('feira do sábado');
    expect(component.dicaDescricao()).toBeNull();
  });

  it('avisa quando a retirada deixaria o saldo negativo', async () => {
    await criar('RETIRADA', 10);
    component.centavos.set(1500);
    expect(component.saldoNegativo()).toContain('5,00');
  });

  it('mostra o mascote preocupado, decorativo, só junto do aviso de saldo negativo', async () => {
    await criar('RETIRADA', 10);
    const mascote = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>('.previa__mascote');

    component.centavos.set(500);
    fixture.detectChanges();
    expect(mascote()).toBeNull();

    component.centavos.set(1500);
    fixture.detectChanges();
    expect(mascote()?.getAttribute('src')).toBe('marca/mascote-preocupado.svg');
    expect(mascote()?.getAttribute('alt')).toBe('');
  });

  it('filtra as categorias pelo nome, ignorando acentos e maiúsculas', async () => {
    await criar('RETIRADA');
    component.busca.set('SAUDE');
    expect(component.categoriasFiltradas().map((c) => c.valor)).toEqual([9]);
    component.busca.set('xyz');
    expect(component.categoriasFiltradas()).toEqual([]);
  });

  it('os atalhos somam ao valor e o botão de zerar limpa', async () => {
    await criar('ENTRADA');
    component.somar(50);
    component.somar(10);
    expect(component.centavos()).toBe(6000);
    component.zerar();
    expect(component.centavos()).toBe(0);
  });

  it('calcula o saldo depois do depósito e da retirada', async () => {
    await criar('ENTRADA', 100);
    component.centavos.set(2550);
    expect(component.saldoDepois()).toBe(125.5);

    fixture.componentRef.setInput('tipo', 'RETIRADA');
    expect(component.saldoDepois()).toBe(74.5);

    // Trocar o tipo busca as categorias do novo tipo
    await fixture.whenStable();
    pedidoCategorias('RETIRADA').flush(CATEGORIAS.RETIRADA);
  });

  it('mostra a categoria escolhida no resumo', async () => {
    await criar('RETIRADA');
    component.form.controls.categoria.setValue(9);
    expect(component.categoriaSelecionada()?.rotulo).toBe('Saúde');
  });

  it('não mostra erro na categoria só por sair do campo', async () => {
    await criar('ENTRADA');
    component.form.controls.categoria.markAsTouched();
    expect(component.campoInvalido('categoria')).toBe(false);

    component.salvar();
    expect(component.campoInvalido('categoria')).toBe(true);
  });

  it('mostra a mensagem de erro quando o backend recusa', async () => {
    await criar('ENTRADA');
    preencher(1000, 1, 'salário');
    component.salvar();
    httpMock.expectOne(`${API}/deposit`).flush(null, { status: 404, statusText: 'Not Found' });

    expect(component.erro()).toContain('carteira');
    expect(component.form.enabled).toBe(true);
  });
});
