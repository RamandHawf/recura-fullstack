import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';

import { RecoveryEvent } from './ledger/recovery-event.entity';
import { LedgerService } from './ledger/ledger.service';
import { RetrySchedulerService } from './retry-engine/retry-scheduler.service';
import { RetryJobsProcessor } from './retry-engine/retry-jobs.processor';
import { SequenceJobsProcessor } from './sequences/sequence-jobs.processor';
import { BillingService } from './billing/billing.service';
import { StripeWebhookController } from './integrations/stripe/stripe-webhook.controller';
import { DeclineQueueProcessor } from './common/decline-queue.processor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      entities: [RecoveryEvent],
      synchronize: process.env.NODE_ENV !== 'production', // use real migrations in prod
    }),
    TypeOrmModule.forFeature([RecoveryEvent]),
    BullModule.forRoot({
      connection: { url: process.env.REDIS_URL },
    }),
    BullModule.registerQueue(
      { name: 'recovery-events' }, // raw webhook events land here first
      { name: 'retry-jobs' },      // scheduled charge retries
      { name: 'sequence-jobs' },   // outbound notification steps
    ),
  ],
  controllers: [StripeWebhookController],
  providers: [
    LedgerService,
    RetrySchedulerService,
    RetryJobsProcessor,
    SequenceJobsProcessor,
    BillingService,
    DeclineQueueProcessor,
  ],
})
export class AppModule {}
