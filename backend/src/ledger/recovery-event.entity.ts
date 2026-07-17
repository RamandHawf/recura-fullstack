import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

// This table is the entire business model. Every decline, retry attempt, and
// eventual outcome is an append-only row here - never updated in place. If a
// row could be silently overwritten, Recura could never prove to a customer
// (or to itself) which recovered payments it's owed a fee for.
export enum RecoveryEventType {
  DECLINE_RECEIVED = 'DECLINE_RECEIVED',
  RETRY_SCHEDULED = 'RETRY_SCHEDULED',
  RETRY_ATTEMPTED = 'RETRY_ATTEMPTED',
  CARD_UPDATE_SENT = 'CARD_UPDATE_SENT',
  RECOVERED = 'RECOVERED',
  ABANDONED = 'ABANDONED',
}

@Entity('recovery_events')
@Index(['tenantId', 'subscriptionRef'])
export class RecoveryEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() tenantId: string;

  // The merchant's own subscription/invoice id (Stripe subscription id, etc)
  // - this is the thread every event in this chain gets tied back to.
  @Column() subscriptionRef: string;

  @Column({ type: 'enum', enum: RecoveryEventType })
  type: RecoveryEventType;

  @Column({ nullable: true }) declineReasonCode: string;

  @Column({ type: 'bigint', nullable: true })
  amountCents: number;

  @Column({ nullable: true }) currency: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn() createdAt: Date;
}
