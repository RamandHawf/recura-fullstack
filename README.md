# Recura — automated payment recovery

Real, runnable NestJS backend + Next.js dashboard. The retry-engine, Stripe
webhook listener, and ledger are fully wired — this section is the actual
answer to "how do I deploy this officially."

## What "official" actually requires, in order

### 1. Register the business (do this before anything else)
To legally take a percentage fee from other businesses' recovered revenue and
receive that money, you need a registered business entity and a business bank
account. This isn't optional scaffolding — Stripe, Paddle, and PayFast all
require a registered business to even approve API/platform access below.
I'm not a lawyer — check with one on entity type and jurisdiction, but this
step blocks every technical step after it.

### 2. Get real API access — this is the actual gate to "live"
- **Stripe**: register at https://dashboard.stripe.com, then apply for
  **Stripe Connect** (you'll be reading *other businesses'* payment events,
  which requires Connect, not a plain API key). Test mode works immediately
  with your own Stripe account; going live for real customers requires
  Stripe's platform review once you request production Connect access.
- **Paddle**: apply to Paddle's partner/reseller program if you want Paddle
  merchants as customers too — separate approval process, separate webhook
  format (you'd extend `integrations/` with a Paddle adapter alongside Stripe).
- **PayFast** (for Pakistani merchants specifically): apply for merchant/
  reseller access directly with PayFast — this is the same PSP licensing
  constraint we hit designing Waypoint's payment layer.
- **SendGrid/Twilio**: standard developer signup, no special approval, needed
  for the recovery-sequence emails/SMS.

### 3. Fill in the TODOs in the code
Two files have the actual external calls stubbed, clearly marked:
- `retry-engine/retry-jobs.processor.ts` — the real `stripe.invoices.pay(...)` call
- `sequences/sequence-jobs.processor.ts` — the real SendGrid/Twilio send calls

Everything around them (webhook verification, decline-code strategy, ledger,
billing) is real and shouldn't need to change.

### 4. Deploy — two honest paths depending on where you are

**Path A — fastest to live (recommended to start):**
Push this repo to GitHub, deploy on **Railway** or **Render**:
- Both read a `docker-compose.yml`-like setup natively or via their own
  Postgres/Redis add-ons
- Point `DATABASE_URL` and `REDIS_URL` at their managed instances
- Set `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` as environment secrets
- Get a live URL in under an hour, no Kubernetes needed yet

**Path B — the scalable path from the earlier architecture design:**
Once you have real customers and load:
```
docker build -t recura-api ./backend
docker build -t recura-web ./frontend
```
Then the same Kubernetes pattern from the travel-agent design: Deployment +
Service per component, ConfigMap/Secret for env vars, HPA (Horizontal Pod
Autoscaler) once you can see real traffic patterns to scale against. Don't
start here — start with Path A and move to this once Path A's single
instance is actually under strain.

### 5. Point Stripe at your live webhook
Once deployed, register your live URL in the Stripe dashboard:
`https://yourdomain.com/webhooks/stripe` — this is what turns "code running
somewhere" into "actually receiving real decline events."

## Local development
```
cp backend/.env.example backend/.env   # fill in Stripe test keys
docker compose up                       # Postgres + Redis + API
cd frontend && npm install && npm run dev
```
Use the Stripe CLI (`stripe listen --forward-to localhost:8080/webhooks/stripe`)
to fire real test webhook events at your local instance before deploying anywhere.
