import { Injectable, signal } from '@angular/core';

/** Prefixo da chave no localStorage; o id do usuário completa a chave (um registro por conta). */
const PREFIXO_VISTO = 'mf:onboarding-visto:';

/**
 * Controla o modal de configuração inicial da carteira (onboarding).
 * - Abre sozinho só na primeira vez que o usuário entra no app (lembrado por conta, no localStorage).
 * - Depois disso, só abre quando o usuário pede (botão "Configurar carteira", na home ou nos avisos das abas).
 * Fica na raiz para sobreviver à troca de abas: a home é recriada a cada navegação.
 */
@Injectable({
  providedIn: 'root',
})
export class OnboardingService {
  private readonly abertoAtual = signal(false);
  readonly aberto = this.abertoAtual.asReadonly();

  abrir(): void {
    this.abertoAtual.set(true);
  }

  fechar(): void {
    this.abertoAtual.set(false);
  }

  /** Abre sozinho se for a primeira entrada desta conta; devolve se abriu. */
  abrirNaPrimeiraVez(usuarioId: number): boolean {
    const chave = PREFIXO_VISTO + usuarioId;
    if (this.lerVisto(chave)) return false;
    this.gravarVisto(chave);
    this.abrir();
    return true;
  }

  // localStorage pode estar indisponível (modo privado restrito): nesse caso, trata como "já visto"
  private lerVisto(chave: string): boolean {
    try {
      return localStorage.getItem(chave) !== null;
    } catch {
      return true;
    }
  }

  private gravarVisto(chave: string): void {
    try {
      localStorage.setItem(chave, new Date().toISOString());
    } catch {
      /* sem armazenamento: o modal ainda abre pelo botão */
    }
  }
}
