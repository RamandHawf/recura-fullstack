export type BillingSummary = {
  tenantId: string;
  recoveredCents: number;
  recoveredSubscriptions: number;
  feeCents: number;
};

export async function getBillingSummary(tenantId: string): Promise<BillingSummary> {
  const res = await fetch(`/api/billing/${tenantId}/summary`);
  if (!res.ok) throw new Error('Failed to load billing summary');
  return res.json();
}
