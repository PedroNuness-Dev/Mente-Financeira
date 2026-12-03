import { Routes } from '@angular/router';
import { AuthComponent } from './components/auth-component/auth-component';
import { LoginComponent } from './components/login-component/login-component';
import { CadastroComponent } from './components/cadastro-component/cadastro-component';
import { LayoutComponent } from './components/layout-component/layout-component';
import { authGuard, guestGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'auth/login', pathMatch: 'full' },
  {
    path: 'auth',
    component: AuthComponent,
    canActivate: [guestGuard],
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      { path: 'login', component: LoginComponent },
      { path: 'cadastro', component: CadastroComponent },
    ],
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      // As abas carregam sob demanda: o pacote inicial fica só com o login e o layout.
      // A visão geral abre logo depois do login, enquanto a splash cobre a tela.
      {
        path: 'home',
        loadComponent: () => import('./components/home-component/home-component').then((m) => m.HomeComponent),
      },
      {
        path: 'movimentacoes',
        loadComponent: () =>
          import('./components/movimentacoes-component/movimentacoes-component').then((m) => m.MovimentacoesComponent),
      },
      {
        path: 'categorias',
        loadComponent: () =>
          import('./components/categorias-component/categorias-component').then((m) => m.CategoriasComponent),
      },
      // Relatórios ficam fora da navbar no MVP (a rota continua para quando a aba voltar)
      {
        path: 'relatorios',
        loadComponent: () =>
          import('./components/relatorios-component/relatorios-component').then((m) => m.RelatoriosComponent),
      },
      {
        path: 'conta',
        loadComponent: () => import('./components/conta-component/conta-component').then((m) => m.ContaComponent),
      },
      // Endereço antigo da aba (era "Ajustes")
      { path: 'configuracoes', redirectTo: 'conta', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'auth/login' },
];