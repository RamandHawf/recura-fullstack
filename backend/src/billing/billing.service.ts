import { Injectable } from '@nestjs/common';
import { LedgerService } from '../ledger/ledger.service';

// Recura's own revenue: a percentage of what it recovered for the tenant
// this billing period. This service reads the same ledger that proves
// recovery happened - there's no separate, potentially-drifting source
// of truth for what Recura is owed.
@Injectable()
export class BillingService {
  private readonly FEE_RATE = 0.07; // 7%, matches the pricing page

  constructor(private ledger: LedgerService) {}

  async calculateInvoiceForPeriod(tenantId: string, from: Date, to: Date) {
    const { totalRecoveredCents, count } = await this.ledger.recoveredRevenueForPeriod(
      tenantId,
      from,
      to,
    );

    return {
      tenantId,
      period: { from, to },
      recoveredCents: totalRecoveredCents,
      recoveredSubscriptions: count,
      feeCents: Math.round(totalRecoveredCents * this.FEE_RATE),
    };
  }
}
