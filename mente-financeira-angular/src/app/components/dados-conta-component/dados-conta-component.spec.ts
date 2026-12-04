import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DadosContaComponent, mesmoValor, TEMPO_ATE_LOGIN_MS } from './dados-conta-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { UsuarioResponse } from '../../interfaces/usuario/UsuarioResponse';

const usuario: UsuarioResponse = {
  id: 1,
  name: 'Pedro Nunes',
  email: 'pedro@exemplo.test',
  creationDate: '2026-12-01T10:00:00',
  updateDate: '2026-12-01T10:00:00',
};

const erro = (status: number) => throwError(() => new HttpErrorResponse({ status }));

describe('mesmoValor', () => {
  it('ignora espaços nas pontas e maiúsculas', () => {
    expect(mesmoValor(' Pedro@Exemplo.test ', 'pedro@exemplo.test')).toBe(true);
    expect(mesmoValor('Pedro', 'Pedro N')).toBe(false);
  });
});

describe('DadosContaComponent', () => {
  let fixture: ComponentFixture<DadosContaComponent>;
  let component: DadosContaComponent;
  const atualizarNome = vi.fn();
  const atualizarEmail = vi.fn();
  const atualizarSenha = vi.fn();
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    atualizarNome.mockReset();
    atualizarEmail.mockReset();
    atualizarSenha.mockReset();

    await TestBed.configureTestingModule({
      imports: [DadosContaComponent],
      providers: [
        {
          provide: UsuarioService,
          useValue: { usuario: signal(usuario), atualizarNome, atualizarEmail, atualizarSenha },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DadosContaComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  async function abrir(campo: 'nome' | 'email' | 'senha') {
    (fixture.nativeElement.querySelector(`#alterar-${campo}`) as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  it('mostra nome e e-mail atuais e abre um editor por vez', async () => {
    expect(texto()).toContain('Pedro Nunes');
    expect(texto()).toContain('pedro@exemplo.test');

    await abrir('nome');
    expect(fixture.nativeElement.querySelector('#editor-nome')).not.toBeNull();
    expect(component.formNome.controls.nome.value).toBe('Pedro Nunes');

    await abrir('senha');
    expect(fixture.nativeElement.querySelector('#editor-nome')).toBeNull();
    expect(fixture.nativeElement.querySelector('#editor-senha')).not.toBeNull();
  });

  it('só mostra erros depois de tentar salvar, e não manda o mesmo nome para o backend', async () => {
    await abrir('nome');
    component.formNome.controls.senha.setValue('abc12345');
    expect(texto()).not.toContain('Esse já é o seu nome.');

    component.salvar('nome');
    await fixture.whenStable();

    expect(texto()).toContain('Esse já é o seu nome.');
    expect(atualizarNome).not.toHaveBeenCalled();
  });

  it('salva o nome, fecha o editor e mostra a confirmação', async () => {
    atualizarNome.mockReturnValue(of({ ...usuario, name: 'Pedro N' }));
    await abrir('nome');
    component.formNome.setValue({ nome: '  Pedro N ', senha: 'abc12345' });

    component.salvar('nome');
    await fixture.whenStable();

    expect(atualizarNome).toHaveBeenCalledWith({ name: 'Pedro N', password: 'abc12345' });
    expect(component.editando()).toBeNull();
    expect(texto()).toContain('Nome atualizado');
  });

  it('senha atual errada (400) aparece no campo de senha', async () => {
    atualizarNome.mockReturnValue(erro(400));
    await abrir('nome');
    component.formNome.setValue({ nome: 'Outro Nome', senha: 'errada123' });

    component.salvar('nome');
    await fixture.whenStable();

    expect(texto()).toContain('Senha incorreta. Confira e tente de novo.');
    expect(component.editando()).toBe('nome');
  });

  it('e-mail em uso (409) vira um aviso no editor', async () => {
    atualizarEmail.mockReturnValue(erro(409));
    await abrir('email');
    component.formEmail.setValue({ email: 'outro@exemplo.test', senha: 'abc12345' });

    component.salvar('email');
    await fixture.whenStable();

    expect(texto()).toContain('Este e-mail já está em uso por outra conta.');
  });

  it('o editor de e-mail começa vazio e a prévia do próximo acesso acompanha a digitação', async () => {
    await abrir('email');
    expect(component.formEmail.controls.email.value).toBe('');
    expect(fixture.nativeElement.querySelector('.proximo__valor').textContent).toContain('seu novo e-mail');

    component.formEmail.controls.email.setValue('novo@exemplo.test');
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.proximo__valor').textContent).toContain('novo@exemplo.test');
    expect(texto()).toContain('Você vai entrar de novo.');
  });

  it('trocar o e-mail confirma na tela e só depois avisa a página com o novo e-mail', async () => {
    atualizarEmail.mockReturnValue(of({ ...usuario, email: 'novo@exemplo.test' }));
    const emailAlterado = vi.fn();
    component.emailAlterado.subscribe(emailAlterado);
    await abrir('email');
    component.formEmail.setValue({ email: 'novo@exemplo.test', senha: 'abc12345' });

    vi.useFakeTimers();
    component.salvar('email');
    fixture.detectChanges();

    expect(atualizarEmail).toHaveBeenCalledWith({ email: 'novo@exemplo.test', password: 'abc12345' });
    expect(texto()).toContain('E-mail alterado!');
    expect(emailAlterado).not.toHaveBeenCalled();

    vi.advanceTimersByTime(TEMPO_ATE_LOGIN_MS);
    expect(emailAlterado).toHaveBeenCalledWith('novo@exemplo.test');
    vi.useRealTimers();
  });

  it('a senha nova precisa ser diferente da atual e confirmada', async () => {
    await abrir('senha');
    component.formSenha.setValue({ atual: 'abc12345', nova: 'abc12345', confirmar: 'outra123' });

    component.salvar('senha');
    await fixture.whenStable();

    expect(texto()).toContain('A nova senha precisa ser diferente da atual.');
    expect(texto()).toContain('As senhas não são iguais.');
    expect(atualizarSenha).not.toHaveBeenCalled();
  });

  it('troca a senha e mostra a confirmação', async () => {
    atualizarSenha.mockReturnValue(of(usuario));
    await abrir('senha');
    component.formSenha.setValue({ atual: 'abc12345', nova: 'nova12345', confirmar: 'nova12345' });

    component.salvar('senha');
    await fixture.whenStable();

    expect(atualizarSenha).toHaveBeenCalledWith({ currentPassword: 'abc12345', newPassword: 'nova12345' });
    expect(texto()).toContain('Senha trocada');
  });
});
