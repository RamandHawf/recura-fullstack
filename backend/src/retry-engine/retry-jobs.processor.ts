import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import Stripe from 'stripe';
import { LedgerService } from '../ledger/ledger.service';
import { RecoveryEventType } from '../ledger/recovery-event.entity';

// Actually re-attempts the charge. Runs as its own worker process in
// production (separate from the API pods) so a burst of retries never
// competes with user-facing request latency.
@Processor('retry-jobs')
export class RetryJobsProcessor extends WorkerHost {
  private stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

  constructor(private ledger: LedgerService) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { tenantId, subscriptionRef } = job.data;

    await this.ledger.record({
      tenantId,
      subscriptionRef,
      type: RecoveryEventType.RETRY_ATTEMPTED,
    });

    // TODO: call stripe.invoices.pay(invoiceId) (or the equivalent for
    // Paddle/PayFast) against the connected account. Wrap in try/catch -
    // a failed retry here should record ABANDONED or trigger the next
    // strategy tier, not throw silently.
  }
}
