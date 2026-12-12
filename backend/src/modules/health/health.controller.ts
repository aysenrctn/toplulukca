import { Controller, Get, HttpStatus } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';

export interface HealthResponse {
  status: 'ok';
  database: 'up';
}

/** Plan 7.12: uygulama ve veritabanı ayakta mı (Docker ve CI için). */
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check(): Promise<HealthResponse> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new AppException(
        ErrorCode.ServiceUnavailable,
        'Veritabanına ulaşılamıyor.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return { status: 'ok', database: 'up' };
  }
}
