/**
 * WalletRegisterRequest do backend. O saldo inicial pode ser zero (nunca negativo).
 * Acima de zero ele vira um depósito, e aí a categoria é obrigatória; com zero, nenhuma movimentação é criada.
 */
export interface CarteiraRequest {
  initialBalance: number;
  initialMovementCategoryId?: number;
}

/** WalletResponse do backend (criar carteira, depósito e retirada). Datas em ISO local. */
export interface CarteiraResponse {
  id: number;
  balance: number;
  creationDate: string;
  updateDate: string;
}

/** BalanceResponse do backend. O service traduz o 404 (ainda sem carteira) para balance null. */
export interface SaldoResponse {
  balance: number | null;
}

/** WalletCheckRequest do backend. */
export interface CarteiraCheck {
  haveWallet: boolean;
}

/** WalletDepositRequest do backend. */
export interface DepositoRequest {
  depositAmount: number;
  /** Id da categoria (GET /api/movements/categories). */
  movementCategory: number;
  /** Opcional: null quando o usuário não descreve (máximo 255 caracteres). */
  description: string | null;
}

/** WalletWithdrawalRequest do backend. */
export interface RetiradaRequest {
  withdrawalAmount: number;
  /** Id da categoria (GET /api/movements/categories). */
  movementCategory: number;
  /** Opcional: null quando o usuário não descreve (máximo 255 caracteres). */
  description: string | null;
}
