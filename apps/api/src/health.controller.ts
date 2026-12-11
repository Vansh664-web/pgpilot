import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { ok: true, service: 'pgpilot-api', ts: new Date().toISOString() };
  }
}
