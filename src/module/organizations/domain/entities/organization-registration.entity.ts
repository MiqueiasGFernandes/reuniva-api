import type { OrganizationDetails } from '../value-objects/organization-details';

const registrationLifetimeMs = 720 * 60 * 60 * 1000;

export enum RegistrationState {
  Pending = 'pending',
  Completed = 'completed',
  Expired = 'expired',
}

export enum RegistrationCompletionStatus {
  Eligible = 'eligible',
  DeadlineReached = 'deadline-reached',
  Approved = 'approved',
  DesignationRejected = 'designation-rejected',
}

type ActiveRegistration = {
  state: RegistrationState.Pending | RegistrationState.Completed;
  organizationId: string;
  identifiedAt: Date;
  expiresAt: Date;
  organization: OrganizationDetails;
  originalRequestMac: Buffer;
  originalRequestMacKeyVersion: number;
};

type RegistrationIdentification = Omit<ActiveRegistration, 'state' | 'expiresAt'> & {
  accountId: string;
  idempotencyKey: string;
};

export class OrganizationRegistrationEntity {
  constructor(
    readonly accountId: string,
    readonly idempotencyKey: string,
    readonly data: ActiveRegistration | { state: RegistrationState.Expired },
  ) {}

  static identify({ accountId, idempotencyKey, ...identification }: RegistrationIdentification): OrganizationRegistrationEntity {
    return new OrganizationRegistrationEntity(accountId, idempotencyKey, {
      ...identification,
      state: RegistrationState.Pending,
      expiresAt: new Date(identification.identifiedAt.getTime() + registrationLifetimeMs),
    });
  }

  hasPendingDetails(): boolean {
    return this.data.state === RegistrationState.Pending;
  }

  hasRetainedData(): this is this & { readonly data: ActiveRegistration } {
    return this.data.state !== RegistrationState.Expired;
  }

  isDueForExpirationAt(now: Date): boolean {
    return this.expirationDelayAt(now) !== null;
  }

  expirationDelayAt(now: Date): number | null {
    if (this.data.state !== RegistrationState.Pending) return null;
    const delay = now.getTime() - this.data.expiresAt.getTime();
    return now.getTime() >= this.data.expiresAt.getTime() ? delay : null;
  }

  completionStatusAt(now: Date): RegistrationCompletionStatus.Eligible | RegistrationState.Completed | RegistrationState.Expired | RegistrationCompletionStatus.DeadlineReached {
    if (this.data.state !== RegistrationState.Pending) return this.data.state;
    return this.isDueForExpirationAt(now) ? RegistrationCompletionStatus.DeadlineReached : RegistrationCompletionStatus.Eligible;
  }

  completionAfterDesignation(now: Date, firstAdministratorWasDesignated: boolean) {
    const status = this.completionStatusAt(now);
    if (status !== RegistrationCompletionStatus.Eligible) return status;
    return firstAdministratorWasDesignated ? RegistrationCompletionStatus.Approved : RegistrationCompletionStatus.DesignationRejected;
  }

  publicDetails() {
    const data = this.data;
    if (data.state === RegistrationState.Expired) return { state: RegistrationState.Expired } as const;
    if (data.state === RegistrationState.Completed) return { state: RegistrationState.Completed, organizationId: data.organizationId } as const;
    return {
      state: RegistrationState.Pending,
      organizationId: data.organizationId,
      expiresAt: data.expiresAt,
      organization: { ...data.organization },
    };
  }
}
