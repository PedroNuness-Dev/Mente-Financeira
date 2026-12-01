import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthHeroComponent } from '../auth-hero-component/auth-hero-component';
import { LogoComponent } from '../logo-component/logo-component';

@Component({
  selector: 'app-auth-component',
  imports: [RouterOutlet, AuthHeroComponent, LogoComponent],
  templateUrl: './auth-component.html',
  styleUrl: './auth-component.scss',
})
export class AuthComponent {
  protected readonly anoAtual = new Date().getFullYear();
}
