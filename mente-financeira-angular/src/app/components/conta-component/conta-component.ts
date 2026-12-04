import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CabecalhoPaginaComponent } from '../cabecalho-pagina-component/cabecalho-pagina-component';
import { CartaoPerfilComponent } from '../cartao-perfil-component/cartao-perfil-component';
import { DadosContaComponent } from '../dados-conta-component/dados-conta-component';
import { ExcluirContaComponent } from '../excluir-conta-component/excluir-conta-component';
import { LoginNavigationState } from '../login-component/login-component';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { AuthService } from '../../services/auth/auth-service';
import { OnboardingService } from '../../services/onboarding/onboarding-service';
import { Tema, ThemeService } from '../../services/theme/theme-service';

/**
 * Aba Conta: o cartão de perfil (com o nível na jornada), os dados de acesso (nome, e-mail, senha),
 * a aparência, a saída e a exclusão da conta.
 * Não depende da carteira, então fica sempre disponível.
 */
@Component({
  selector: 'app-conta-component',
  imports: [CabecalhoPaginaComponent, CartaoPerfilComponent, DadosContaComponent, ExcluirContaComponent],
  templateUrl: './conta-component.html',
  styleUrl: './conta-component.scss',
})
export class ContaComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly onboardingService = inject(OnboardingService);

  readonly usuario = inject(UsuarioService).usuario;
  readonly excluindo = signal(false);
  readonly tema = this.themeService.tema;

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

  /** O token carrega o e-mail antigo e parou de valer: entra de novo, já com o novo e-mail preenchido. */
  aoAlterarEmail(email: string): void {
    this.sairPara({ email, aviso: 'E-mail alterado! Seu novo e-mail já está preenchido: digite sua senha para continuar.' });
  }

  /** Conta excluída: limpa o que restava dela neste aparelho e volta para o login. */
  aoExcluirConta(): void {
    const usuario = this.usuario();
    if (usuario) this.onboardingService.esquecer(usuario);
    this.excluindo.set(false);
    this.sairPara({ aviso: 'Sua conta foi excluída, com todos os seus dados. Obrigado por ter usado o Mente Financeira.' });
  }

  private sairPara(state: LoginNavigationState): void {
    this.authService.logout();
    this.router.navigate(['/auth/login'], { replaceUrl: true, state });
  }
}
