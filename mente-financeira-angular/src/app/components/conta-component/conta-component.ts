import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { AuthService } from '../../services/auth/auth-service';
import { Tema, ThemeService } from '../../services/theme/theme-service';
import { formatarDataBr, lerDataHora } from '../../utils/formatar-data';

/** "hoje", "3 dias", "2 meses", "1 ano"... desde o cadastro. */
export function tempoDesde(criacao: Date | null, agora = new Date()): string {
  if (!criacao) return '—';
  const dias = Math.max(0, Math.floor((agora.getTime() - criacao.getTime()) / 86_400_000));
  if (dias < 1) return 'hoje';
  if (dias < 30) return dias === 1 ? '1 dia' : `${dias} dias`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? '1 mês' : `${meses} meses`;
  const anos = Math.floor(meses / 12);
  return anos === 1 ? '1 ano' : `${anos} anos`;
}

/** Até duas iniciais do nome, para o avatar. */
export function iniciaisDe(nome: string | undefined): string {
  return (nome ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('');
}

/**
 * Aba Conta: quem está usando o app, a aparência e a saída da conta.
 * Não depende da carteira, então fica sempre disponível.
 */
@Component({
  selector: 'app-conta-component',
  imports: [CabecalhoPaginaComponent],
  templateUrl: './conta-component.html',
  styleUrl: './conta-component.scss',
})
export class ContaComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);

  readonly usuario = inject(UsuarioService).usuario;
  readonly tema = this.themeService.tema;

  readonly iniciais = computed(() => iniciaisDe(this.usuario()?.name));
  readonly membroDesde = computed(() => formatarDataBr(this.usuario()?.creationDate));
  readonly tempoComoMembro = computed(() => tempoDesde(lerDataHora(this.usuario()?.creationDate)));

  readonly opcoesTema: { valor: Tema; nome: string }[] = [
    { valor: 'claro', nome: 'Claro' },
    { valor: 'escuro', nome: 'Escuro' },
  ];

  /** Escolhe o tema; a troca parte do cartão clicado, como no botão da navbar. */
  escolherTema(tema: Tema, evento: MouseEvent): void {
    if (tema === this.tema()) return;
    const { left, top, width, height } = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    this.themeService.alternar({ x: left + width / 2, y: top + height / 2 });
  }

  sair(): void {
    this.authService.logout();
    // replaceUrl: o "voltar" do navegador não retorna para uma tela do app já deslogado
    this.router.navigate(['/auth/login'], { replaceUrl: true });
  }
}
