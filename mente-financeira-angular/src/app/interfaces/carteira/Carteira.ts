import { Movimentacao } from '../movimentacao/Movimentacao';

/** WalletRequestDTO do backend. */
export interface CarteiraRequest {
  initialBalance: number;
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
  movementCategory: string;
  description: string;
}

/** WalletWithdrawalRequest do backend. */
export interface RetiradaRequest {
  withdrawalAmount: number;
  movementCategory: string;
  description: string;
}
