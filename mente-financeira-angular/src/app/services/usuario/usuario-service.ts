import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { tap } from 'rxjs';
import { API_URL } from '../../api';
import { UsuarioRequest } from '../../interfaces/usuario/UsuarioRequest';
import { UsuarioResponse } from '../../interfaces/usuario/UsuarioResponse';
import {
  AtualizarEmailRequest,
  AtualizarNomeRequest,
  AtualizarSenhaRequest,
  ExcluirContaRequest,
} from '../../interfaces/usuario/AtualizacaoUsuario';

@Injectable({
  providedIn: 'root',
})
export class UsuarioService {
  
  private httpClient = inject(HttpClient);
  private url = API_URL;

  private usuarioAtual = signal<UsuarioResponse | null>(null);
  readonly usuario = this.usuarioAtual.asReadonly();

  cadastrarUsuario(usuarioRequest: UsuarioRequest) {
    return this.httpClient.post<UsuarioResponse>(`${this.url}/api/users`, usuarioRequest);
  }

  /** Remove o perfil da memória (usado no logout). */
  limpar(): void {
    this.usuarioAtual.set(null);
  }

  buscarPerfilDoUsuarioAutenticado() {
    return this.httpClient
      .get<UsuarioResponse>(`${this.url}/api/users/me`)
      .pipe(tap((res) => this.usuarioAtual.set(res)));
  }

  /** Troca o nome (exige a senha atual) e já atualiza o perfil em memória. */
  atualizarNome(corpo: AtualizarNomeRequest) {
    return this.httpClient
      .put<UsuarioResponse>(`${this.url}/api/users/name/me`, corpo)
      .pipe(tap((res) => this.usuarioAtual.set(res)));
  }

  /**
   * Troca o e-mail (exige a senha atual). O token carrega o e-mail antigo,
   * então depois disso a sessão deixa de valer: quem chama precisa mandar o usuário entrar de novo.
   */
  atualizarEmail(corpo: AtualizarEmailRequest) {
    return this.httpClient
      .put<UsuarioResponse>(`${this.url}/api/users/email/me`, corpo)
      .pipe(tap((res) => this.usuarioAtual.set(res)));
  }

  /** Troca a senha (exige a atual). A sessão continua valendo. */
  atualizarSenha(corpo: AtualizarSenhaRequest) {
    return this.httpClient
      .put<UsuarioResponse>(`${this.url}/api/users/password/me`, corpo)
      .pipe(tap((res) => this.usuarioAtual.set(res)));
  }

  /** Exclui a conta e todos os dados dela (204). Não dá para desfazer. */
  excluirConta(corpo: ExcluirContaRequest) {
    return this.httpClient.delete<void>(`${this.url}/api/users/me`, { body: corpo });
  }
}