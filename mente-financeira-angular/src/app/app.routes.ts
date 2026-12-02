import { Routes } from '@angular/router';
import { AuthComponent } from './components/auth-component/auth-component';
import { LoginComponent } from './components/login-component/login-component';
import { CadastroComponent } from './components/cadastro-component/cadastro-component';
import { LayoutComponent } from './components/layout-component/layout-component';
import { HomeComponent } from './components/home-component/home-component';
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
      { path: 'home', component: HomeComponent },
      // As abas carregam sob demanda: o pacote inicial fica só com login, layout e visão geral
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
      {
        path: 'relatorios',
        loadComponent: () =>
          import('./components/relatorios-component/relatorios-component').then((m) => m.RelatoriosComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () =>
          import('./components/configuracoes-component/configuracoes-component').then((m) => m.ConfiguracoesComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'auth/login' },
];