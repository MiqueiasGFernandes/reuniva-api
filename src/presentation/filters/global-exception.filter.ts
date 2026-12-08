import {
  type ArgumentsHost,
  BadRequestException,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { HttpServer } from '@nestjs/common';
import { ProblemError, type ProblemErrorDetails } from '../../domain/exceptions/problem-error';
import { requestContext } from '../../observability';

const statusTitle = (status: HttpStatus) => HttpStatus[status].replaceAll('_', ' ')
  .toLowerCase().replace(/\b\w/g, character => character.toUpperCase());

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private readonly adapter: HttpServer) {}

  catch(error: Error, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();
    const request = host.switchToHttp().getRequest<{ url?: string }>();
    const instance = request.url ?? '/';
    if (error instanceof ProblemError) {
      this.replyProblem(response, instance, {
        type: error.type,
        title: error.title,
        status: error.status,
        detail: error.message,
        extensions: error.extensions,
      });
      return;
    }
    if (error instanceof BadRequestException) {
      this.replyProblem(response, instance, {
        type: 'urn:reuniva:problems:validation-error',
        title: 'Invalid request',
        status: HttpStatus.BAD_REQUEST,
        detail: 'Invalid request',
        extensions: { code: 'VALIDATION_ERROR', fields: [] },
      });
      return;
    }
    if (error instanceof HttpException) {
      const status = error.getStatus() as HttpStatus;
      const body = error.getResponse();
      const details = typeof body === 'object' && body !== null ? body as Record<string, unknown> : {};
      const code = typeof details.code === 'string' ? details.code : `HTTP_${status}`;
      const detail = typeof details.message === 'string' ? details.message
        : typeof body === 'string' ? body : statusTitle(status);
      const extensions = {
        ...(typeof details.code === 'string' && { code: details.code }),
        ...(Array.isArray(details.fields) && { fields: details.fields }),
      };
      this.replyProblem(response, instance, {
        type: `urn:reuniva:problems:${code.toLowerCase().replaceAll('_', '-')}`,
        title: statusTitle(status),
        status,
        detail,
        extensions,
      });
      return;
    }
    this.logger.error({ event: 'registration_request_failed', message: 'Falha inesperada no processamento da requisição.', requestId: requestContext.getStore() ?? null });
    this.replyProblem(response, instance, {
      type: 'urn:reuniva:problems:internal-error',
      title: statusTitle(HttpStatus.INTERNAL_SERVER_ERROR),
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'Registration unavailable',
      extensions: { code: 'INTERNAL_ERROR' },
    });
  }

  private replyProblem(
    response: unknown,
    instance: string,
    { type, title, status, detail, extensions = {} }: ProblemErrorDetails,
  ): void {
    this.adapter.setHeader(response, 'Content-Type', 'application/problem+json');
    this.adapter.reply(response, {
      type,
      title,
      status,
      detail,
      instance,
      ...extensions,
    }, status as HttpStatus);
  }
}
