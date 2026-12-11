import { Body, Controller, Headers, Post, BadRequestException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

@Controller('webhooks')
export class WebhooksController {
  @Post('razorpay')
  async razorpay(@Body() body: any, @Headers('x-razorpay-signature') sig?: string) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !sig) throw new BadRequestException('Missing webhook signature');
    const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex');
    if (expected !== sig) throw new BadRequestException('Invalid signature');

    const eventId = body?.event_id || body?.payload?.payment?.entity?.id;
    if (!eventId) throw new BadRequestException('Missing event id');
    const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

    // idempotency: unique provider+event_id
    const { error } = await admin.from('webhook_events').insert({
      provider: 'razorpay',
      event_id: eventId,
      event_type: body?.event,
      payload: body,
      status: 'received',
    });
    if (error && (error.code === '23505' || String(error.message).includes('duplicate'))) {
      return { ok: true, duplicate: true };
    }
    if (error) throw new BadRequestException(error.message);
    return { ok: true };
  }
}
