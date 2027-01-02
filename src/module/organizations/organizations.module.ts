import { GetMemberRecordUseCase } from './application/use-cases/get-member-record.use-case';
import { ACCOUNT_INVITATIONS } from '../identity/application/ports/account-invitation.repository';
import { EMAIL_GATEWAY } from '../identity/application/ports/email-gateway.port';
import { IssueAccountInvitationUseCase } from '../identity/application/use-cases/issue-account-invitation.use-case';
import { ConfirmAccountInvitationUseCase } from '../identity/application/use-cases/confirm-account-invitation.use-case';
import { PgAccountInvitationRepository } from '../identity/infrastructure/pg-account-invitation.repository';
import { ResendEmailAdapter } from '../identity/infrastructure/providers/resend-email.adapter';
import { AccountInvitationRetentionScheduler } from '../identity/infrastructure/account-invitation-retention.scheduler';
import { PgAccountConfirmationRateLimiter } from '../identity/infrastructure/pg-account-confirmation-rate-limiter';
import { ACCOUNT_CONFIRMATION_RATE_LIMITER } from '../identity/application/ports/account-confirmation-rate-limiter.port';
import { AccountInvitationsController } from '../identity/presentation/account-invitations.controller';
import { ACCOUNT_RECOVERY_REPOSITORY } from '../identity/application/ports/account-recovery.repository';
import { PgAccountRecoveryRepository } from '../identity/infrastructure/pg-account-recovery.repository';
import { RecoveryTokenAdapter } from '../identity/infrastructure/providers/recovery-token.adapter';
import { RECOVERY_TOKEN_PORT } from '../identity/application/ports/recovery-token.port';
import { RequestAccountRecoveryUseCase } from '../identity/application/use-cases/request-account-recovery.use-case';
import { CompleteAccountRecoveryUseCase } from '../identity/application/use-cases/complete-account-recovery.use-case';
import { AccountRecoveryController } from '../identity/presentation/account-recovery.controller';
import { AccountRecoveryDeliveryRunner } from '../identity/infrastructure/account-recovery-delivery.runner';
import { RevokeOrganizationMembershipUseCase } from './application/use-cases/revoke-organization-membership.use-case';
import { OrganizationMembershipController } from './presentation/organization-membership.controller';
import { MembershipInvitationController } from './presentation/membership-invitation.controller';
import { ManageMembershipInvitationsUseCase } from './application/use-cases/manage-membership-invitations.use-case';
import { MEMBERSHIP_INVITATIONS } from './application/ports/membership-invitations.port';
import { PgMembershipInvitationsRepository } from './infrastructure/pg-membership-invitations.repository';
import { MEMBERSHIP_INVITATION_SECRET } from './application/ports/membership-invitation-secret.port';
import { MembershipInvitationSecretAdapter } from './infrastructure/membership-invitation-secret.adapter';
import { MembershipInvitationRunner } from './infrastructure/membership-invitation.runner';
import { LeaveOrganizationMembershipUseCase } from './application/use-cases/leave-organization-membership.use-case';
import { START_ACCOUNT_INVITATION } from './application/ports/start-account-invitation.port';
import { IssueAccountInvitationAdapter } from './infrastructure/issue-account-invitation.adapter';
import { AuthorizeRosterAccessUseCase } from './application/use-cases/authorize-roster-access.use-case';
import { ROSTER_ACCESS } from './application/ports/roster-access.port';
import { PgRosterAccessRepository } from './infrastructure/pg-roster-access.repository';
import { RosterAccessController } from './presentation/roster-access.controller';
import { MemberRecordController } from './presentation/member-record.controller';
import { SearchMembersUseCase } from './application/use-cases/search-members.use-case';
import { ListRosterUseCase } from './application/use-cases/list-roster.use-case';
import { CorrectMemberRecordUseCase } from './application/use-cases/correct-member-record.use-case';
import { RegisterRosterEntryUseCase } from './application/use-cases/register-roster-entry.use-case';
import { RegisterRosterExitUseCase } from './application/use-cases/register-roster-exit.use-case';
import { CreateMemberUseCase } from './application/use-cases/create-member.use-case';
import { MEMBER_RECORD_REPOSITORY } from './domain/repositories/member-record.repository';
import { PgMemberRecordRepository } from './infrastructure/pg-member-record.repository';
import { AccessRosterAdministrationUseCase } from './application/use-cases/access-roster-administration.use-case';
import { GrantRosterMaintenanceUseCase } from './application/use-cases/grant-roster-maintenance.use-case';
import { RevokeRosterMaintenanceUseCase } from './application/use-cases/revoke-roster-maintenance.use-case';
import { ListRosterAccessAuditUseCase } from './application/use-cases/list-roster-access-audit.use-case';
import { Module } from '@nestjs/common';
import { OrganizationDetailsMapper } from './application/mappers/organization-details.mapper';
import { REGISTRATION_REPOSITORY } from './domain/repositories/organization-registration.repository';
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
import { firstAdministratorProvider } from './infrastructure/providers/first-administrator.provider';
import { PgFirstAdministratorRepository } from './infrastructure/pg-first-administrator.repository';
import { FIRST_ADMINISTRATOR_REPOSITORY } from './domain/repositories/first-administrator.repository';
import { DesignateFirstAdministratorUseCase } from './application/use-cases/designate-first-administrator.use-case';
import { ViewFirstAdministratorAuditUseCase } from './application/use-cases/view-first-administrator-audit.use-case';
import { FirstAdministratorAuditController } from './presentation/first-administrator-audit.controller';
import { registrationMacKeysProvider } from './infrastructure/providers/registration-mac-keys.provider';
import { registrationPoolProvider } from './infrastructure/providers/registration-pool.provider';
import { applicationLoggerProvider } from '../../infrastructure/providers/logger.provider';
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

import { MemberImportPreviewController } from './presentation/member-import-preview.controller';
import { CreateMemberImportPreviewUseCase, GetMemberImportPreviewUseCase } from './application/use-cases/member-import-preview.use-case';
import { MEMBER_IMPORT_PREVIEWS } from './domain/repositories/member-import-preview.repository';
import { MEMBER_IMPORT_SPREADSHEET } from './application/ports/member-import-spreadsheet.port';
import { PgMemberImportPreviewRepository } from './infrastructure/pg-member-import-preview.repository';
import { XlsxMemberImportSpreadsheet } from './infrastructure/xlsx-member-import-spreadsheet';
import { MemberImportRetentionRunner } from './infrastructure/member-import-retention.runner';

@Module({
  exports: [
    AuthorizeRosterAccessUseCase,
    CompleteOrganizationRegistrationUseCase,
    CloseRequestingAccountUseCase,
    ExpireOverdueRegistrationRequestsUseCase,
  ],
  controllers: [MemberImportPreviewController, OrganizationMembershipController, MembershipInvitationController, FirstAdministratorAuditController, RosterAccessController, MemberRecordController, OrganizationRegistrationController, IdentitySessionController, AccountInvitationsController, AccountRecoveryController],
  providers: [
    CreateMemberImportPreviewUseCase,
    GetMemberImportPreviewUseCase,
    PgMemberImportPreviewRepository,
    { provide: MEMBER_IMPORT_PREVIEWS, useExisting: PgMemberImportPreviewRepository },
    { provide: MEMBER_IMPORT_SPREADSHEET, useClass: XlsxMemberImportSpreadsheet },
    MemberImportRetentionRunner,
    CreateMemberUseCase,
    RegisterRosterEntryUseCase,
    RegisterRosterExitUseCase,
    CorrectMemberRecordUseCase,
    SearchMembersUseCase,
    ListRosterUseCase,
    GetMemberRecordUseCase,
    { provide: MEMBER_RECORD_REPOSITORY, useClass: PgMemberRecordRepository },
    RevokeOrganizationMembershipUseCase,
    ManageMembershipInvitationsUseCase,
    LeaveOrganizationMembershipUseCase,
    { provide: MEMBERSHIP_INVITATIONS, useClass: PgMembershipInvitationsRepository },
    { provide: MEMBERSHIP_INVITATION_SECRET, useClass: MembershipInvitationSecretAdapter },
    MembershipInvitationRunner,
    { provide: START_ACCOUNT_INVITATION, useClass: IssueAccountInvitationAdapter },
    AuthorizeRosterAccessUseCase,
    { provide: ROSTER_ACCESS, useClass: PgRosterAccessRepository },
    AccessRosterAdministrationUseCase,
    GrantRosterMaintenanceUseCase,
    RevokeRosterMaintenanceUseCase,
    ListRosterAccessAuditUseCase,
    PgFirstAdministratorRepository,
    { provide: FIRST_ADMINISTRATOR_REPOSITORY, useExisting: PgFirstAdministratorRepository },
    firstAdministratorProvider,
    DesignateFirstAdministratorUseCase,
    ViewFirstAdministratorAuditUseCase,
    registrationIdentityProvider,
    { provide: IDENTITY_ACCOUNT_REPOSITORY, useClass: PgIdentityAccountRepository },
    { provide: IDENTIFIER_PORT, useClass: UuidIdentifierAdapter },
    { provide: ACCESS_TOKEN_PORT, useClass: CryptoAccessTokenAdapter },
    CreateSessionUseCase,
    CloseSessionUseCase,
    passwordVerifierProvider,
    passwordHasherProvider,
    CreateAccountUseCase,
    IssueAccountInvitationUseCase,
    ConfirmAccountInvitationUseCase,
    PgAccountInvitationRepository,
    PgAccountRecoveryRepository,
    { provide: ACCOUNT_RECOVERY_REPOSITORY, useExisting: PgAccountRecoveryRepository },
    RecoveryTokenAdapter,
    { provide: RECOVERY_TOKEN_PORT, useExisting: RecoveryTokenAdapter },
    RequestAccountRecoveryUseCase,
    CompleteAccountRecoveryUseCase,
    AccountRecoveryDeliveryRunner,
    AccountInvitationRetentionScheduler,
    PgAccountConfirmationRateLimiter,
    { provide: ACCOUNT_CONFIRMATION_RATE_LIMITER, useExisting: PgAccountConfirmationRateLimiter },
    { provide: ACCOUNT_INVITATIONS, useExisting: PgAccountInvitationRepository },
    { provide: EMAIL_GATEWAY, useClass: ResendEmailAdapter },
    registrationClockProvider,
    registrationPoolProvider,
    applicationLoggerProvider,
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
