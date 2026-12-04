/** Resumo de tudo o que a pessoa registrou desde o cadastro (`GET .../movements/summary`). */
export interface ResumoMovimentacoes {
  totalIncome: number;
  totalWithdrawal: number;
  movementCountTotal: number;
  movementCountWithdrawal: number;
  movementCountDeposit: number;
  /** Meses diferentes (ano + mês) com pelo menos uma movimentação. */
  activeMonths: number;
}
