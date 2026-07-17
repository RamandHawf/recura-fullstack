// Maps card decline codes to a strategy. This table is the actual product -
// everything else is plumbing around this decision. Reason codes here follow
// Stripe's decline_code values; adapt if you add Paddle/PayFast, which use
// their own vocab and need their own mapping into this same shape.
export enum RecoveryStrategy {
  RETRY_AFTER_PAYDAY = 'RETRY_AFTER_PAYDAY',  // insufficient_funds
  REQUEST_CARD_UPDATE = 'REQUEST_CARD_UPDATE', // expired_card, incorrect_number
  RETRY_SHORT_DELAY = 'RETRY_SHORT_DELAY',     // processing_error, try_again_later
  DO_NOT_RETRY = 'DO_NOT_RETRY',               // stolen_card, lost_card, fraudulent
}

const STRATEGY_BY_DECLINE_CODE: Record<string, RecoveryStrategy> = {
  insufficient_funds: RecoveryStrategy.RETRY_AFTER_PAYDAY,
  expired_card: RecoveryStrategy.REQUEST_CARD_UPDATE,
  incorrect_number: RecoveryStrategy.REQUEST_CARD_UPDATE,
  invalid_expiry_month: RecoveryStrategy.REQUEST_CARD_UPDATE,
  processing_error: RecoveryStrategy.RETRY_SHORT_DELAY,
  try_again_later: RecoveryStrategy.RETRY_SHORT_DELAY,
  stolen_card: RecoveryStrategy.DO_NOT_RETRY,
  lost_card: RecoveryStrategy.DO_NOT_RETRY,
  fraudulent: RecoveryStrategy.DO_NOT_RETRY,
};

export function strategyForDeclineCode(code: string): RecoveryStrategy {
  return STRATEGY_BY_DECLINE_CODE[code] ?? RecoveryStrategy.RETRY_SHORT_DELAY;
}
