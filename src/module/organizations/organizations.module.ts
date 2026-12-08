import { Module } from '@nestjs/common';
import { OrganizationDetailsMapper } from './application/mappers/organization-details.mapper';
import { REGISTRATION_REPOSITORY } from './application/ports/organization-registration.repository';
import { AccessOrganizationRegistrationUseCase } from './application/use-cases/access-organization-registration.use-case';
import { CloseRequestingAccountUseCase } from './application/use-cases/close-requesting-account.use-case';
import { CompleteOrganizationRegistrationUseCase } from './application/use-cases/complete-organization-registration.use-case';
import { CorrectOrganizationRegistrationDetailsUseCase } from './application/use-cases/correct-organization-registration-details.use-case';
import { ExpireOverdueRegistrationRequestsUseCase } from './application/use-cases/expire-overdue-registration-requests.use-case';
import { registrationCompletionProvider } from './application/use-cases/registration-completion.provider';
import {
  ExpireRegistrationOnCompletionStrategy,
  SuccessfulRegistrationCompletionStrategy,
} from './application/use-cases/registration-completion.strategy';
import { SubmitOrganizationRegistrationRequestUseCase } from './application/use-cases/submit-organization-registration-request.use-case';
import { ViewOrganizationRegistrationRequestUseCase } from './application/use-cases/view-organization-registration-request.use-case';
import { PgOrganizationRegistrationMapper } from './infrastructure/mappers/pg-organization-registration.mapper';
import { PgOrganizationRegistrationRepository } from './infrastructure/pg-organization-registration.repository';
import { registrationClockProvider } from './infrastructure/providers/registration-clock.provider';
import { unavailableRegistrationDesignationProvider } from './infrastructure/providers/registration-integration.providers';
import { registrationMacKeysProvider } from './infrastructure/providers/registration-mac-keys.provider';
import { registrationPoolProvider } from './infrastructure/providers/registration-pool.provider';
import { registrationLoggerProvider } from './infrastructure/providers/registration-logger.provider';
import { registrationIdentityProvider } from '../identity/infrastructure/registration-identity.provider';
import { PgIdentityAccountRepository } from '../identity/infrastructure/pg-identity-account.repository';
import { IDENTITY_ACCOUNT_REPOSITORY } from '../identity/application/ports/identity-account.repository';
import { CreateSessionUseCase } from '../identity/application/use-cases/create-session.use-case';
import { CloseSessionUseCase } from '../identity/application/use-cases/close-session.use-case';
import { passwordHasherProvider, passwordVerifierProvider } from '../identity/infrastructure/providers/scrypt-password.provider';
import { CreateAccountUseCase } from '../identity/application/use-cases/create-account.use-case';
import { IDENTIFIER_PORT } from '../identity/application/ports/identifier.port';
import { UuidIdentifierAdapter } from '../identity/infrastructure/providers/uuid-identifier.adapter';
import { ACCESS_TOKEN_PORT } from '../identity/application/ports/access-token.port';
import { CryptoAccessTokenAdapter } from '../identity/infrastructure/providers/crypto-access-token.adapter';
import { IdentitySessionController } from '../identity/presentation/identity-session.controller';
import { RegistrationExpirationRunner } from './infrastructure/registration-expiration.runner';
import { OrganizationRegistrationController } from './presentation/organization-registration.controller';

@Module({
  exports: [
    CompleteOrganizationRegistrationUseCase,
    CloseRequestingAccountUseCase,
    ExpireOverdueRegistrationRequestsUseCase,
  ],
  controllers: [OrganizationRegistrationController, IdentitySessionController],
  providers: [
    unavailableRegistrationDesignationProvider,
    registrationIdentityProvider,
    { provide: IDENTITY_ACCOUNT_REPOSITORY, useClass: PgIdentityAccountRepository },
    { provide: IDENTIFIER_PORT, useClass: UuidIdentifierAdapter },
    { provide: ACCESS_TOKEN_PORT, useClass: CryptoAccessTokenAdapter },
    CreateSessionUseCase,
    CloseSessionUseCase,
    passwordVerifierProvider,
    passwordHasherProvider,
    CreateAccountUseCase,
    registrationClockProvider,
    registrationPoolProvider,
    registrationLoggerProvider,
    registrationMacKeysProvider,
    OrganizationDetailsMapper,
    PgOrganizationRegistrationMapper,
    {
      provide: REGISTRATION_REPOSITORY,
      useClass: PgOrganizationRegistrationRepository,
    },
    SubmitOrganizationRegistrationRequestUseCase,
    AccessOrganizationRegistrationUseCase,
    ViewOrganizationRegistrationRequestUseCase,
    CorrectOrganizationRegistrationDetailsUseCase,
    SuccessfulRegistrationCompletionStrategy,
    ExpireRegistrationOnCompletionStrategy,
    registrationCompletionProvider,
    CompleteOrganizationRegistrationUseCase,
    CloseRequestingAccountUseCase,
    ExpireOverdueRegistrationRequestsUseCase,
    RegistrationExpirationRunner,
  ],
})
export class OrganizationsModule {}
