import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { RetrySchedulerService } from '../retry-engine/retry-scheduler.service';

// Consumes the raw webhook events queued by StripeWebhookController and
// hands them to the retry scheduler. This extra hop (webhook -> raw queue
// -> this processor -> retry-scheduler) keeps webhook ingestion dumb and
// fast, and keeps the actual decision logic testable in isolation from
// any HTTP/webhook concerns.
@Processor('recovery-events')
export class DeclineQueueProcessor extends WorkerHost {
  constructor(private retryScheduler: RetrySchedulerService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== 'decline-received') return;

    const invoice = job.data.invoice;
    await this.retryScheduler.handleDecline({
      tenantId: job.data.tenantId,
      subscriptionRef: invoice.subscription,
      declineReasonCode: invoice.last_finalization_error?.decline_code ?? 'unknown',
      amountCents: invoice.amount_due,
      currency: invoice.currency,
    });
  }
}
