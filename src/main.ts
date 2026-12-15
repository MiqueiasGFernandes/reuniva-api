import { type INestApplication, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './presentation/filters/global-exception.filter';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { logLevelsFor, requestContext } from './observability';
import { loadLocalEnvironment } from './infrastructure/load-local-environment';

export function configureHttp(app: INestApplication): void {
  app.use((_request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const requestId = randomUUID();
    response.setHeader('X-Request-Id', requestId);
    requestContext.run(requestId, next);
  });
  app.getHttpAdapter().get('/health', (_request: IncomingMessage, response: ServerResponse) => {
    response.statusCode = 204;
    response.end();
  });
  app.useGlobalFilters(new GlobalExceptionFilter(app.getHttpAdapter()));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}

async function bootstrap(): Promise<void> {
  loadLocalEnvironment();
  const app = await NestFactory.create(AppModule, {
    logger: logLevelsFor(process.env.LOG_LEVEL ?? 'log'),
  });
  configureHttp(app);
  await app.listen(process.env.PORT ?? 3000);
}

if (require.main === module) {
  void bootstrap();
}
