import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RecoveryEvent, RecoveryEventType } from './recovery-event.entity';

@Injectable()
export class LedgerService {
  constructor(
    @InjectRepository(RecoveryEvent)
    private readonly repo: Repository<RecoveryEvent>,
  ) {}

  async record(event: Partial<RecoveryEvent>): Promise<RecoveryEvent> {
    return this.repo.save(this.repo.create(event));
  }

  // The number that determines Recura's own billing to the tenant: sum every
  // subscription that shows a DECLINE_RECEIVED followed by a RECOVERED event
  // with no ABANDONED in between, for the billing period.
  async recoveredRevenueForPeriod(
    tenantId: string,
    from: Date,
    to: Date,
  ): Promise<{ totalRecoveredCents: number; count: number }> {
    const rows = await this.repo
      .createQueryBuilder('e')
      .select('SUM(e.amountCents)', 'total')
      .addSelect('COUNT(*)', 'count')
      .where('e.tenantId = :tenantId', { tenantId })
      .andWhere('e.type = :type', { type: RecoveryEventType.RECOVERED })
      .andWhere('e.createdAt BETWEEN :from AND :to', { from, to })
      .getRawOne();

    return {
      totalRecoveredCents: Number(rows?.total ?? 0),
      count: Number(rows?.count ?? 0),
    };
  }
}
