import { afterNextRender, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, map, of } from 'rxjs';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { CarteiraService } from '../../services/carteira/carteira-service';
import { MovimentacaoService } from '../../services/movimentacao/movimentacao-service';
import { formatarMoeda } from '../../utils/formatar-moeda';
import { mensagemErroExclusaoConta } from '../../utils/mensagens-erro';

const TEMPO_FECHAR_MS = 200;

/** O que a conta tem hoje (null = não deu para saber). */
export interface ResumoConta {
  saldo: number | null;
  movimentacoes: number | null;
}

export interface ItemPerdido {
  icone: 'perfil' | 'carteira' | 'historico' | 'analises';
  texto: string;
}

/**
 * A lista do que some com a conta. Usa os números da conta quando os conhece,
 * para o aviso ser concreto ("seu saldo de R$ 1.200,00", "as 37 movimentações").
 */
export function itensPerdidos(resumo: ResumoConta | null): ItemPerdido[] {
  const saldo = resumo?.saldo;
  const total = resumo?.movimentacoes;

  let historico = 'Todo o histórico de depósitos e retiradas';
  if (total === 1) historico = 'A 1 movimentação que você registrou';
  else if (total != null && total > 1) historico = `As ${total} movimentações que você registrou`;

  return [
    { icone: 'perfil', texto: 'Seu perfil: nome, e-mail e senha' },
    { icone: 'carteira', texto: saldo != null ? `Sua carteira e o saldo de ${formatarMoeda(saldo)}` : 'Sua carteira e o saldo' },
    { icone: 'historico', texto: historico },
    { icone: 'analises', texto: 'Os resumos do mês e as análises por categoria' },
  ];
}

/**
 * Confirmação da exclusão da conta: deixa claro que tudo será perdido, pede que o usuário
 * marque que entendeu e confirme a senha. Faz o DELETE /api/users/me e avisa a tela quando deu certo.
 */
@Component({
  selector: 'app-excluir-conta',
  imports: [ReactiveFormsModule],
  templateUrl: './excluir-conta-component.html',
  styleUrl: './excluir-conta-component.scss',
})
export class ExcluirContaComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usuarioService = inject(UsuarioService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly botaoCancelar = viewChild.required<ElementRef<HTMLButtonElement>>('botaoCancelar');
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly concluido = output<void>();
  readonly fechado = output<void>();

  readonly form = this.fb.group({
    ciente: [false, Validators.requiredTrue],
    senha: ['', Validators.required],
  });

  readonly itens = signal<ItemPerdido[]>(itensPerdidos(null));
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly fechando = signal(false);
  readonly mostrarSenha = signal(false);
  readonly erro = signal<string | null>(null);

  constructor() {
    // Números da conta para o aviso; se algo falhar, o texto genérico continua valendo
    forkJoin({
      saldo: inject(CarteiraService).buscarSaldo().pipe(
        map((r) => r.balance),
        catchError(() => of(null)),
      ),
      movimentacoes: inject(MovimentacaoService).contarTodas().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed())
      .subscribe((resumo) => this.itens.set(itensPerdidos(resumo)));

    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
      // Foco no botão seguro: Enter por engano não apaga nada
      this.botaoCancelar().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
    });
  }

  erroCiente(): boolean {
    return this.enviado() && this.form.controls.ciente.invalid;
  }

  erroSenha(): string | null {
    const c = this.form.controls.senha;
    if (!this.enviado() || c.valid) return null;
    if (c.hasError('incorreta')) return 'Senha incorreta. Sua conta não foi excluída.';
    return 'Confirme sua senha para excluir a conta.';
  }

  alternarSenha(): void {
    this.mostrarSenha.update((valor) => !valor);
  }

  confirmar(): void {
    if (this.enviando()) return;
    this.enviado.set(true);
    this.erro.set(null);
    if (this.form.invalid) return;

    this.enviando.set(true);
    this.usuarioService.excluirConta({ password: this.form.controls.senha.value }).subscribe({
      next: () => this.encerrar(() => this.concluido.emit()),
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        const mensagem = mensagemErroExclusaoConta(erro);
        if (mensagem) this.erro.set(mensagem);
        else this.form.controls.senha.setErrors({ incorreta: true });
      },
    });
  }

  fechar(): void {
    if (this.enviando() || this.fechando()) return;
    this.encerrar(() => this.fechado.emit());
  }

  aoCancelar(evento: Event): void {
    evento.preventDefault();
    this.fechar();
  }

  aoClicarFundo(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement) this.fechar();
  }

  private encerrar(depois: () => void): void {
    this.fechando.set(true);
    this.timer = setTimeout(depois, TEMPO_FECHAR_MS);
  }
}
