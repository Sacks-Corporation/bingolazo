import { Controller, Get } from '@nestjs/common';

// Solo indica que el proceso está vivo. No consulta MongoDB a propósito: un
// corte breve de la base no debe hacer que Render reinicie el servicio.
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
