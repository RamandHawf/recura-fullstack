import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

// Sends the actual recovery outreach (email/SMS/WhatsApp). Kept as its own
// queue/processor so a notification-provider outage never blocks retry
// scheduling, and vice versa.
@Processor('sequence-jobs')
export class SequenceJobsProcessor extends WorkerHost {
  async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'card-update-sequence':
        // TODO: send a hosted card-update link via SendGrid/Twilio.
        // The link points to a Stripe-Elements-backed page - card data
        // never transits Recura's own servers.
        break;
      case 'recovery-sequence':
        // TODO: escalating email -> SMS -> WhatsApp, timed per step.
        break;
    }
  }
}
