import { Controller, Post, Req, Res, Headers, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import Stripe from 'stripe';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

// Deliberately thin, per the same principle as the WhatsApp webhook in
// Waflo's design: verify the signature, push to a queue, return 200
// immediately. Stripe retries aggressively on slow/failed responses, so
// nothing heavy (retry scheduling, notifications) happens in this request.
@Controller('webhooks/stripe')
export class StripeWebhookController {
  private stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

  constructor(@InjectQueue('recovery-events') private queue: Queue) {}

  @Post()
  async handle(
    @Req() req: Request & { rawBody: Buffer },
    @Res() res: Response,
    @Headers('stripe-signature') signature: string,
  ) {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        req.rawBody,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET!,
      );
    } catch (err) {
      // Invalid signature - reject outright, never process an unverified body.
      return res.status(HttpStatus.BAD_REQUEST).send(`Webhook signature invalid: ${err.message}`);
    }

    if (event.type === 'invoice.payment_failed') {
      await this.queue.add('decline-received', {
        tenantId: event.account, // the connected account this event belongs to
        invoice: event.data.object,
      });
    }

    if (event.type === 'invoice.payment_succeeded') {
      await this.queue.add('payment-succeeded', {
        tenantId: event.account,
        invoice: event.data.object,
      });
    }

    // Always ack fast - Stripe interprets non-2xx or slow responses as
    // delivery failure and will keep retrying the same event.
    return res.status(HttpStatus.OK).send({ received: true });
  }
}
