import { HttpErrorResponse } from '@angular/common/http';

/*
 * Mensagens exibidas ao usuário a partir do status HTTP.
 * Propositalmente NÃO usam o corpo de erro do backend (campo "messagem"),
 * que ainda está com nome provisório e traz textos técnicos em inglês.
 */

const SEM_CONEXAO = 'Não conseguimos falar com o servidor. Verifique sua conexão e tente novamente.';

export function mensagemErroLogin(erro: HttpErrorResponse): string {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400 || erro.status === 401) return 'E-mail ou senha inválidos.';
  return 'Algo deu errado ao entrar. Tente novamente em instantes.';
}

export function mensagemErroCadastro(erro: HttpErrorResponse): string {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400 || erro.status === 409) {
    return 'Não foi possível criar sua conta. Confira os dados — este e-mail pode já estar cadastrado.';
  }
  return 'Algo deu errado ao criar sua conta. Tente novamente em instantes.';
}

export function mensagemErroCarteira(erro: HttpErrorResponse): string {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400) return 'Não foi possível usar esse valor como saldo inicial. Confira o número digitado e tente de novo.';
  if (erro.status === 409) return 'Sua carteira já foi configurada. Atualize a página para ver seu painel.';
  return 'Algo deu errado ao criar sua carteira. Tente novamente em instantes.';
}

export function mensagemErroMovimentacao(erro: HttpErrorResponse): string {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400) return 'Confira os dados: o valor mínimo é R$ 0,01, a categoria e a descrição são obrigatórias.';
  // 404: sem carteira ou categoria que não existe mais
  if (erro.status === 404) return 'Não encontramos sua carteira ou essa categoria. Atualize a página e tente de novo.';
  return 'Algo deu errado ao registrar a movimentação. Tente novamente em instantes.';
}

/**
 * Ajustes da conta (nome, e-mail, senha). O 400 vira `null`: é senha atual incorreta
 * (o front já barra os outros casos), e a tela mostra isso no próprio campo de senha.
 */
export function mensagemErroDadosConta(erro: HttpErrorResponse): string | null {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400) return null;
  if (erro.status === 409) return 'Este e-mail já está em uso por outra conta.';
  return 'Algo deu errado ao salvar. Tente novamente em instantes.';
}

/** Exclusão da conta. O 400 (senha incorreta) também fica no campo, então vira `null`. */
export function mensagemErroExclusaoConta(erro: HttpErrorResponse): string | null {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 400) return null;
  return 'Algo deu errado ao excluir sua conta. Nada foi apagado: tente novamente em instantes.';
}

export function mensagemErroExclusao(erro: HttpErrorResponse): string {
  if (erro.status === 0) return SEM_CONEXAO;
  if (erro.status === 404) return 'Não encontramos essa movimentação. Ela pode já ter sido excluída: atualize a lista.';
  return 'Algo deu errado ao excluir a movimentação. Tente novamente em instantes.';
}
