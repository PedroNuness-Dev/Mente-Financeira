import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UsuarioService } from '../../services/usuario/usuario-service';
import { ThemeService } from '../../services/theme/theme-service';
import { SplashService } from '../../services/splash/splash-service';
import { LogoComponent } from '../logo-component/logo-component';

/** Itens da navbar: o ícone é uma lista de "d" de <path> (traço 24x24). */
export const ITENS_NAV = [
  { rota: '/home', nome: 'Visão geral', icone: ['M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M3 10h18', 'M7 14h3'] },
  { rota: '/movimentacoes', nome: 'Movimentações', icone: ['M4 7h13M17 7l-3-3M17 7l-3 3', 'M20 17H7M7 17l3-3M7 17l3 3'] },
  { rota: '/categorias', nome: 'Categorias', icone: ['M12 3a9 9 0 1 0 9 9', 'M12 3v9l6.5 3.5', 'M15 3.5A9 9 0 0 1 20.5 9H15z'] },
  { rota: '/conta', nome: 'Conta', icone: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20a7.5 7.5 0 0 1 15 0'] },
] as const;

/** Distância de rolagem a partir da qual a navbar fica compacta. */
const LIMITE_COMPACTO_PX = 24;

/** Mesmo breakpoint do SCSS: abaixo dele não há cápsula, só a marca e o tema no topo. */
const CONSULTA_CELULAR = '(max-width: 640px)';

@Component({
  selector: 'app-layout-component',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, LogoComponent],
  templateUrl: './layout-component.html',
  styleUrl: './layout-component.scss',
})
export class LayoutComponent implements OnInit {
  private usuarioService = inject(UsuarioService);
  private router = inject(Router);
  private themeService = inject(ThemeService);
  private splash = inject(SplashService);

  carregando = signal(true);
  erro = signal(false);
  tema = this.themeService.tema;

  /** No celular a marca fica direto sobre a página (sem a cápsula escura): segue o tema. */
  private readonly celular = signal(false);
  readonly fundoMarca = computed(() => (this.celular() ? 'tema' : 'escuro'));

  readonly itens = ITENS_NAV;
  /** Posição e largura da pílula que marca o link ativo (ou o que está sob o mouse). */
  readonly pilula = signal({ x: 0, w: 0 });
  readonly rolou = signal(false);
  /** Pílula fraca que segue o mouse; visivel = false quando o mouse sai do trilho. */
  readonly sombra = signal({ x: 0, w: 0, visivel: false });
  private readonly trilho = viewChild<ElementRef<HTMLElement>>('trilho');

  constructor() {
    // A classe do routerLinkActive só muda depois da navegação: mede no quadro seguinte
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        this.medirNoProximoQuadro();
        this.confirmarSelecao();
      });
    afterNextRender(() => {
      this.medirNoProximoQuadro();
      if (typeof matchMedia !== 'function') return;
      const consulta = matchMedia(CONSULTA_CELULAR);
      this.celular.set(consulta.matches);
      consulta.addEventListener?.('change', (e) => this.celular.set(e.matches));
    });
  }

  @HostListener('window:resize')
  aoRedimensionar(): void {
    this.medirAtivo();
  }

  @HostListener('window:scroll')
  aoRolar(): void {
    this.rolou.set(window.scrollY > LIMITE_COMPACTO_PX);
  }

  /**
   * Mouse sobre um link: a pílula fraca desliza até ele, e a forte fica no ativo.
   * Ao sair, a fraca volta para baixo da forte e some (o próximo hover parte dali).
   */
  espiar(evento: MouseEvent | null): void {
    const sobre = evento?.currentTarget as HTMLElement | undefined;
    const alvo = sobre ?? this.linkAtivo();
    if (alvo) this.sombra.set({ x: alvo.offsetLeft, w: alvo.offsetWidth, visivel: !!sobre });
    else this.sombra.update((s) => ({ ...s, visivel: false }));
  }

  /** Posiciona a pílula forte no link da página atual. */
  private medirAtivo(): void {
    const ativo = this.linkAtivo();
    this.pilula.set(ativo ? { x: ativo.offsetLeft, w: ativo.offsetWidth } : { x: 0, w: 0 });
    if (!this.sombra().visivel) this.espiar(null);
  }

  private linkAtivo(): HTMLElement | null {
    return this.trilho()?.nativeElement.querySelector<HTMLElement>('.trilho__link--ativo') ?? null;
  }

  /** Clicou: a pílula forte chega no novo link e dá um "aperto" de confirmação. */
  private confirmarSelecao(): void {
    requestAnimationFrame?.(() => {
      this.trilho()
        ?.nativeElement.querySelector<HTMLElement>('.trilho__pilula')
        ?.animate?.(
          [{ scale: '1 1' }, { scale: '0.9 0.82' }, { scale: '1.04 1.06' }, { scale: '1 1' }],
          { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        );
    });
  }

  private medirNoProximoQuadro(): void {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this.medirAtivo());
    else this.medirAtivo();
  }

  ngOnInit(): void {
    // Com o perfil carregado (ou com erro), a splash de boas-vindas pode sair
    this.usuarioService.buscarPerfilDoUsuarioAutenticado().subscribe({
      next: () => {
        this.carregando.set(false);
        this.splash.liberar();
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
        this.splash.liberar();
      },
    });
  }

  alternarTema(evento: MouseEvent): void {
    const botao = evento.currentTarget as HTMLElement;
    const { left, top, width, height } = botao.getBoundingClientRect();
    this.themeService.alternar({ x: left + width / 2, y: top + height / 2 });
  }
}
