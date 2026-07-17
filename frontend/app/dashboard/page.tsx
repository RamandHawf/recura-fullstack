import { getBillingSummary } from '@/lib/api';

export default async function DashboardPage() {
  let summary;
  try {
    summary = await getBillingSummary('demo-tenant');
  } catch {
    summary = null;
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '48px 24px' }}>
      <h1 style={{ fontFamily: 'Sora, sans-serif', fontSize: 26, fontWeight: 700 }}>
        Recovery summary
      </h1>
      {summary ? (
        <div style={{ marginTop: 24 }}>
          <p>Recovered: ${(summary.recoveredCents / 100).toFixed(2)}</p>
          <p>Recovered subscriptions: {summary.recoveredSubscriptions}</p>
          <p>Recura fee (7%): ${(summary.feeCents / 100).toFixed(2)}</p>
        </div>
      ) : (
        <p style={{ color: '#5B6470', marginTop: 16 }}>
          No data yet — connect a Stripe account to start seeing recovered payments here.
        </p>
      )}
    </main>
  );
}
