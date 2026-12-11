import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('API integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the health check', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ ok: true, service: 'pgpilot-api' });
    expect(typeof res.body.ts).toBe('string');
  });

  it('rejects a webhook without a signature', async () => {
    await request(app.getHttpServer())
      .post('/api/webhooks/razorpay')
      .send({ event: 'payment.captured' })
      .expect(400);
  });

  it('rejects an unknown route with 404', async () => {
    await request(app.getHttpServer()).get('/api/does-not-exist').expect(404);
  });

  it('does not require auth for the health check', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });
});
