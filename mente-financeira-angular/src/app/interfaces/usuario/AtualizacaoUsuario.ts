/** PUT /api/users/name/me: todo ajuste da conta pede a senha atual. */
export interface AtualizarNomeRequest {
  name: string;
  password: string;
}

/** PUT /api/users/email/me */
export interface AtualizarEmailRequest {
  email: string;
  password: string;
}

/** PUT /api/users/password/me */
export interface AtualizarSenhaRequest {
  currentPassword: string;
  newPassword: string;
}

/** DELETE /api/users/me (com corpo) */
export interface ExcluirContaRequest {
  password: string;
}
