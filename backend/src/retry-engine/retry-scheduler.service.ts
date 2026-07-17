import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { RecoveryStrategy, strategyForDeclineCode } from './decline-reason';
import { LedgerService } from '../ledger/ledger.service';
import { RecoveryEventType } from '../ledger/recovery-event.entity';

interface DeclineContext {
  tenantId: string;
  subscriptionRef: string;
  declineReasonCode: string;
  amountCents: number;
  currency: string;
}

@Injectable()
export class RetrySchedulerService {
  constructor(
    @InjectQueue('retry-jobs') private retryQueue: Queue,
    @InjectQueue('sequence-jobs') private sequenceQueue: Queue,
    private ledger: LedgerService,
  ) {}

  async handleDecline(ctx: DeclineContext): Promise<void> {
    await this.ledger.record({
      tenantId: ctx.tenantId,
      subscriptionRef: ctx.subscriptionRef,
      type: RecoveryEventType.DECLINE_RECEIVED,
      declineReasonCode: ctx.declineReasonCode,
      amountCents: ctx.amountCents,
      currency: ctx.currency,
    });

    const strategy = strategyForDeclineCode(ctx.declineReasonCode);

    switch (strategy) {
      case RecoveryStrategy.DO_NOT_RETRY:
        // Never retry a stolen/fraudulent card - that's not lost revenue,
        // that's a fraud signal. Flag it and stop, don't chase it.
        await this.ledger.record({
          tenantId: ctx.tenantId,
          subscriptionRef: ctx.subscriptionRef,
          type: RecoveryEventType.ABANDONED,
          metadata: { reason: 'non-retryable decline code' },
        });
        return;

      case RecoveryStrategy.REQUEST_CARD_UPDATE:
        // Skip retry entirely - a retry against an expired card is doomed.
        await this.sequenceQueue.add('card-update-sequence', ctx);
        await this.ledger.record({
          tenantId: ctx.tenantId,
          subscriptionRef: ctx.subscriptionRef,
          type: RecoveryEventType.CARD_UPDATE_SENT,
        });
        return;

      case RecoveryStrategy.RETRY_AFTER_PAYDAY: {
        const delayMs = this.msUntilNextPayWindow();
        await this.retryQueue.add('charge-retry', ctx, { delay: delayMs });
        // Also start the recovery-message sequence in parallel - a nudge
        // often gets the customer to fix things before the retry even fires.
        await this.sequenceQueue.add('recovery-sequence', ctx, { delay: 60 * 60 * 1000 });
        break;
      }

      case RecoveryStrategy.RETRY_SHORT_DELAY:
        await this.retryQueue.add('charge-retry', ctx, { delay: 4 * 60 * 60 * 1000 }); // 4h
        break;
    }

    await this.ledger.record({
      tenantId: ctx.tenantId,
      subscriptionRef: ctx.subscriptionRef,
      type: RecoveryEventType.RETRY_SCHEDULED,
      metadata: { strategy },
    });
  }

  // Simplified payday heuristic: most salaried declines clear around the
  // 1st or 15th. A real version would learn this per-customer from their
  // own payment history, but this is a reasonable, honest default to ship
  // with on day one.
  private msUntilNextPayWindow(): number {
    const now = new Date();
    const day = now.getDate();
    const targetDay = day < 15 ? 15 : 1;
    const target = new Date(now.getFullYear(), now.getMonth() + (targetDay === 1 ? 1 : 0), targetDay);
    return Math.max(target.getTime() - now.getTime(), 60 * 60 * 1000);
  }
}
