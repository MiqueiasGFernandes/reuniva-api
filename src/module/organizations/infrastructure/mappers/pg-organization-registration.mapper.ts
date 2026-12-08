import { Injectable } from '@nestjs/common';
import { OrganizationDetails } from '../../domain/value-objects/organization-details';
import {
  OrganizationRegistrationEntity,
  RegistrationState,
} from '../../domain/entities/organization-registration.entity';

export type RegistrationRow = {
  requester_account_id: string;
  idempotency_key: string;
} & ({ state: RegistrationState.Expired } | {
  organization_id: string;
  state: Exclude<RegistrationState, RegistrationState.Expired>;
  identified_at: Date;
  expires_at: Date;
  original_request_mac: Buffer;
  original_request_mac_key_version: number;
  name: string;
  municipality: string;
  state_code: string;
  email: string;
  phone: string;
});

@Injectable()
export class PgOrganizationRegistrationMapper {
  toDomain(row: RegistrationRow): OrganizationRegistrationEntity {
    return new OrganizationRegistrationEntity(
      row.requester_account_id,
      row.idempotency_key,
      row.state === RegistrationState.Expired ? { state: RegistrationState.Expired } : {
        state: row.state,
        organizationId: row.organization_id,
        identifiedAt: row.identified_at.getTime(),
        expiresAt: row.expires_at.getTime(),
        originalRequestMac: row.original_request_mac,
        originalRequestMacKeyVersion: row.original_request_mac_key_version,
        organization: OrganizationDetails.restore({
          name: row.name,
          municipality: row.municipality,
          stateCode: row.state_code,
          email: row.email,
          phone: row.phone,
        }),
      }
    );
  }

  toPersistence({ accountId, idempotencyKey, data }: OrganizationRegistrationEntity) {
    if (data.state !== RegistrationState.Pending) throw new Error('Only pending registrations can be inserted');

    return [
      accountId,
      idempotencyKey,
      data.organizationId,
      new Date(data.identifiedAt),
      new Date(data.expiresAt),
      data.originalRequestMac,
      data.originalRequestMacKeyVersion,
      data.organization.name,
      data.organization.municipality,
      data.organization.stateCode,
      data.organization.email,
      data.organization.phone,
    ];
  }
}
