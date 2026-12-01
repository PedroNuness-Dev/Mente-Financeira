import { Movimentacao } from '../movimentacao/Movimentacao';

/** WalletRegisterRequest do backend: o saldo inicial vira um depósito na categoria informada. */
export interface CarteiraRequest {
  initialBalance: number;
  initialMovementCategoryId: number;
}

/** WalletResponseDTO do backend. */
export interface CarteiraResponse {
  id: number;
  balance: number;
  movement: Movimentacao;
}

/** BalanceResponse do backend (GET /api/user/wallet/balance). null quando ainda não há carteira. */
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
  description: string;
}

/** WalletWithdrawalRequest do backend. */
export interface RetiradaRequest {
  withdrawalAmount: number;
  /** Id da categoria (GET /api/movements/categories). */
  movementCategory: number;
  description: string;
}
