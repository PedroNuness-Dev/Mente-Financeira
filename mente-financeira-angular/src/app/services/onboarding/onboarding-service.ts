import { Injectable, signal } from '@angular/core';

/**
 * Prefixo da chave no localStorage; o id e a data de criação da conta completam a chave.
 * Só o id não basta: com o banco recriado (H2 do perfil dev, ou uma conta apagada) outra conta
 * recebe o mesmo id e herdaria o "já visto" da anterior.
 */
const PREFIXO_VISTO = 'mf:onboarding-visto:';

/** O que identifica uma conta para lembrar do onboarding. */
export interface ContaOnboarding {
  id: number;
  creationDate: string;
}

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
  abrirNaPrimeiraVez(conta: ContaOnboarding): boolean {
    const chave = `${PREFIXO_VISTO}${conta.id}:${conta.creationDate}`;
    if (this.lerVisto(chave)) return false;
    this.gravarVisto(chave);
    this.abrir();
    return true;
  }

  /** Apaga a marca de "já visto" da conta (usado ao excluir a conta: nada dela fica no aparelho). */
  esquecer(conta: ContaOnboarding): void {
    try {
      localStorage.removeItem(`${PREFIXO_VISTO}${conta.id}:${conta.creationDate}`);
    } catch {
      /* sem armazenamento: não há o que apagar */
    }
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
