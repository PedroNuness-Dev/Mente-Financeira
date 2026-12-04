import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { mensagemErroDadosConta } from '../../utils/mensagens-erro';
import {
  EMAIL_PATTERN,
  SENHA_PATTERN,
  SENHA_TAMANHO_MINIMO,
  senhaNovaDiferente,
  senhasIguais,
} from '../../utils/validadores';

export type CampoConta = 'nome' | 'email' | 'senha';

const TEMPO_SALVO_MS = 3200;

/** Quanto tempo a confirmação "E-mail alterado" fica na tela antes de ir para o login. */
export const TEMPO_ATE_LOGIN_MS = 2200;

/** Compara nomes e e-mails sem ligar para espaços nas pontas nem maiúsculas. */
export function mesmoValor(a: string | undefined, b: string | undefined): boolean {
  return (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
}

/**
 * Dados de acesso da aba Conta: nome, e-mail e senha, cada um com o próprio editor
 * (um aberto por vez). Todo ajuste pede a senha atual, como o backend exige.
 * Trocar o e-mail invalida a sessão (o token carrega o e-mail): a tela avisa e emite `emailAlterado`.
 */
@Component({
  selector: 'app-dados-conta',
  imports: [ReactiveFormsModule, NgTemplateOutlet],
  templateUrl: './dados-conta-component.html',
  styleUrl: './dados-conta-component.scss',
})
export class DadosContaComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usuarioService = inject(UsuarioService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private timerSalvo: ReturnType<typeof setTimeout> | null = null;
  private timerLogin: ReturnType<typeof setTimeout> | null = null;

  readonly usuario = this.usuarioService.usuario;

  /** O novo e-mail, depois que a troca deu certo. */
  readonly emailAlterado = output<string>();

  readonly editando = signal<CampoConta | null>(null);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly erro = signal<string | null>(null);
  readonly mostrarSenha = signal(false);
  readonly salvo = signal<CampoConta | null>(null);

  readonly formNome = this.fb.group({
    nome: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    senha: ['', Validators.required],
  });

  readonly formEmail = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.pattern(EMAIL_PATTERN)]],
    senha: ['', Validators.required],
  });

  readonly formSenha = this.fb.group(
    {
      atual: ['', Validators.required],
      nova: ['', [Validators.required, Validators.minLength(SENHA_TAMANHO_MINIMO), Validators.pattern(SENHA_PATTERN)]],
      confirmar: ['', Validators.required],
    },
    { validators: [senhaNovaDiferente('atual', 'nova'), senhasIguais('nova', 'confirmar')] },
  );

  readonly dicaSenha = `${SENHA_TAMANHO_MINIMO} ou mais caracteres, com uma letra e um número.`;

  /** O que está sendo digitado no novo e-mail: alimenta a prévia do próximo login. */
  readonly novoEmail = toSignal(this.formEmail.controls.email.valueChanges, { initialValue: '' });

  /** Preenchido depois que a troca deu certo: mostra a confirmação antes de ir para o login. */
  readonly emailTrocado = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.timerSalvo) clearTimeout(this.timerSalvo);
      if (this.timerLogin) clearTimeout(this.timerLogin);
    });
  }

  /** Abre (ou fecha, se já estiver aberto) o editor de um campo. */
  alternar(campo: CampoConta): void {
    if (this.enviando()) return;
    if (this.editando() === campo) {
      this.fechar();
      return;
    }

    const usuario = this.usuario();
    this.formNome.reset({ nome: usuario?.name ?? '', senha: '' });
    // O e-mail começa vazio: apagar o atual para digitar outro era trabalho à toa
    this.formEmail.reset({ email: '', senha: '' });
    this.formSenha.reset();
    this.enviado.set(false);
    this.erro.set(null);
    this.mostrarSenha.set(false);
    this.salvo.set(null);
    this.editando.set(campo);

    afterNextRender(() => this.focar(`#campo-${campo}`, true), { injector: this.injector });
  }

  fechar(): void {
    const campo = this.editando();
    if (!campo || this.enviando()) return;
    this.editando.set(null);
    afterNextRender(() => this.focar(`#alterar-${campo}`), { injector: this.injector });
  }

  alternarSenha(): void {
    this.mostrarSenha.update((valor) => !valor);
  }

  salvar(campo: CampoConta): void {
    if (this.enviando()) return;
    this.enviado.set(true);
    this.erro.set(null);

    const form = this.formDe(campo);
    this.marcarValorRepetido(campo);
    if (form.invalid) return;

    this.enviando.set(true);
    this.requisicao(campo).subscribe({
      next: () => this.aoSalvar(campo),
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        const mensagem = mensagemErroDadosConta(erro);
        if (mensagem) this.erro.set(mensagem);
        else this.controleSenha(campo).setErrors({ incorreta: true });
      },
    });
  }

  // ---------- Mensagens dos campos (só depois de tentar salvar) ----------

  erroNome(): string | null {
    const c = this.formNome.controls.nome;
    if (!this.enviado() || c.valid) return null;
    if (c.hasError('required')) return 'Informe seu nome.';
    if (c.hasError('minlength')) return 'O nome precisa ter pelo menos 2 caracteres.';
    if (c.hasError('maxlength')) return 'Use até 100 caracteres.';
    if (c.hasError('mesmo')) return 'Esse já é o seu nome.';
    return null;
  }

  erroEmail(): string | null {
    const c = this.formEmail.controls.email;
    if (!this.enviado() || c.valid) return null;
    if (c.hasError('required')) return 'Informe o novo e-mail.';
    if (c.hasError('mesmo')) return 'Esse já é o seu e-mail.';
    return 'Digite um e-mail válido, como nome@email.com.';
  }

  erroSenhaAtual(controle: AbstractControl): string | null {
    if (!this.enviado() || controle.valid) return null;
    if (controle.hasError('incorreta')) return 'Senha incorreta. Confira e tente de novo.';
    return 'Informe sua senha atual.';
  }

  erroNovaSenha(): string | null {
    if (!this.enviado()) return null;
    const c = this.formSenha.controls.nova;
    if (c.hasError('required')) return 'Crie a nova senha.';
    if (c.invalid) return `Use ${SENHA_TAMANHO_MINIMO} ou mais caracteres, com uma letra e um número.`;
    if (this.formSenha.hasError('senhaRepetida')) return 'A nova senha precisa ser diferente da atual.';
    return null;
  }

  erroConfirmacao(): string | null {
    if (!this.enviado()) return null;
    if (this.formSenha.controls.confirmar.hasError('required')) return 'Repita a nova senha.';
    if (this.formSenha.hasError('senhasDiferentes')) return 'As senhas não são iguais.';
    return null;
  }

  // ---------- Internos ----------

  private formDe(campo: CampoConta): FormGroup {
    if (campo === 'nome') return this.formNome;
    if (campo === 'email') return this.formEmail;
    return this.formSenha;
  }

  private controleSenha(campo: CampoConta): AbstractControl {
    if (campo === 'nome') return this.formNome.controls.senha;
    if (campo === 'email') return this.formEmail.controls.senha;
    return this.formSenha.controls.atual;
  }

  /** Nome ou e-mail iguais aos atuais não vão para o backend. */
  private marcarValorRepetido(campo: CampoConta): void {
    const usuario = this.usuario();
    if (campo === 'nome') {
      const c = this.formNome.controls.nome;
      if (c.valid && mesmoValor(c.value, usuario?.name)) c.setErrors({ mesmo: true });
    } else if (campo === 'email') {
      const c = this.formEmail.controls.email;
      if (c.valid && mesmoValor(c.value, usuario?.email)) c.setErrors({ mesmo: true });
    }
  }

  private requisicao(campo: CampoConta): Observable<unknown> {
    if (campo === 'nome') {
      const { nome, senha } = this.formNome.getRawValue();
      return this.usuarioService.atualizarNome({ name: nome.trim(), password: senha });
    }
    if (campo === 'email') {
      const { email, senha } = this.formEmail.getRawValue();
      return this.usuarioService.atualizarEmail({ email: email.trim(), password: senha });
    }
    const { atual, nova } = this.formSenha.getRawValue();
    return this.usuarioService.atualizarSenha({ currentPassword: atual, newPassword: nova });
  }

  private aoSalvar(campo: CampoConta): void {
    if (campo === 'email') {
      // A sessão deixou de valer: confirma na tela e, em seguida, a página manda para o login
      // (enviando continua true até sair, para nada mais ser enviado com o token antigo)
      const email = this.formEmail.controls.email.value.trim();
      this.emailTrocado.set(email);
      this.timerLogin = setTimeout(() => this.emailAlterado.emit(email), TEMPO_ATE_LOGIN_MS);
      return;
    }

    this.enviando.set(false);
    this.editando.set(null);
    this.salvo.set(campo);
    if (this.timerSalvo) clearTimeout(this.timerSalvo);
    this.timerSalvo = setTimeout(() => this.salvo.set(null), TEMPO_SALVO_MS);
    afterNextRender(() => this.focar(`#alterar-${campo}`), { injector: this.injector });
  }

  private focar(seletor: string, selecionar = false): void {
    const el = this.host.nativeElement.querySelector<HTMLElement>(seletor);
    el?.focus();
    if (selecionar && el instanceof HTMLInputElement) el.select();
  }
}
