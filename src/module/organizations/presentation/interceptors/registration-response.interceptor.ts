import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import { validateSync } from 'class-validator';
import { defer, finalize, map, tap, type Observable } from 'rxjs';
import {
  CompletedRegistrationDto,
  ExpiredRegistrationDto,
  OrganizationDetailsDto,
  PendingRegistrationDto,
  type OrganizationRegistrationDto,
} from '../../application/dtos/organization-registration.dto';
import { RegistrationState } from '../../domain/entities/organization-registration.entity';
import { requestContext } from '../../../../observability';

const responseTypes = {
  pending: PendingRegistrationDto,
  completed: CompletedRegistrationDto,
  expired: ExpiredRegistrationDto,
} as const;

@Injectable()
export class RegistrationResponseInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RegistrationResponseInterceptor.name);

  intercept(_context: ExecutionContext, next: CallHandler<OrganizationRegistrationDto>): Observable<OrganizationRegistrationDto> {
    return defer(() => {
      const start = performance.now();
      let outcome = 'error';
      return next.handle().pipe(
        map(result => {
          const dto = Object.assign(new responseTypes[result.state](), result);
          if (dto.state === RegistrationState.Pending) {
            dto.expiresAt = new Date(dto.expiresAt as unknown as number);
            dto.organization = Object.assign(new OrganizationDetailsDto(), dto.organization);
          }
          if (validateSync(dto, { whitelist: true, forbidNonWhitelisted: true }).length) {
            throw new Error('Invalid organization registration response');
          }
          return dto;
        }),
        tap(() => { outcome = 'success'; }),
        finalize(() => {
          this.logger.debug({ event: 'registration_request', message: 'Processamento da solicitação de cadastro encerrado.', outcome, durationMs: performance.now() - start, requestId: requestContext.getStore() ?? null });
        }),
      );
    });
  }
}
