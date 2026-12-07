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
import { InvalidRegistration } from '../../module/organizations/application/exceptions/invalid-registration';
import { RegistrationError } from '../../module/organizations/domain/exceptions/registration-error';
import { requestContext } from '../../observability';

const registrationErrors: Record<RegistrationError['code'], [HttpStatus, string]> = {
  UNAUTHORIZED: [HttpStatus.UNAUTHORIZED, 'Authentication is required'],
  REGISTRATION_NOT_FOUND: [HttpStatus.NOT_FOUND, 'Registration unavailable'],
  REGISTRATION_EXPIRED: [HttpStatus.CONFLICT, 'Registration expired'],
  REGISTRATION_ALREADY_COMPLETED: [HttpStatus.CONFLICT, 'Registration already completed'],
  DESIGNATION_REJECTED: [HttpStatus.FORBIDDEN, 'Designation rejected'],
  IDEMPOTENCY_CONFLICT: [HttpStatus.CONFLICT, 'Idempotency key is in use'],
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private readonly adapter: HttpServer) {}

  catch(error: Error, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();
    if (error instanceof InvalidRegistration) {
      this.adapter.reply(response, {
        code: 'VALIDATION_ERROR', message: error.message, fields: error.fields,
      }, HttpStatus.BAD_REQUEST);
      return;
    }
    if (error instanceof RegistrationError) {
      const [status, message] = registrationErrors[error.code];
      this.adapter.reply(response, { code: error.code, message }, status);
      return;
    }
    if (error instanceof BadRequestException) {
      this.adapter.reply(response, {
        code: 'VALIDATION_ERROR', message: 'Invalid request', fields: [],
      }, HttpStatus.BAD_REQUEST);
      return;
    }
    if (error instanceof HttpException) {
      this.adapter.reply(response, error.getResponse(), error.getStatus());
      return;
    }
    this.logger.error({ event: 'registration_request_failed', message: 'Falha inesperada no processamento da requisição.', requestId: requestContext.getStore() ?? null });
    this.adapter.reply(response, {
      code: 'INTERNAL_ERROR', message: 'Registration unavailable',
    }, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
