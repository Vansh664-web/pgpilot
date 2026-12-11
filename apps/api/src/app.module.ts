import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HealthController } from './health.controller';
import { WebhooksController } from './webhooks.controller';
import { RateLimitMiddleware } from './rate-limit.middleware';

@Module({
  controllers: [HealthController, WebhooksController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RateLimitMiddleware).forRoutes('*');
  }
}
