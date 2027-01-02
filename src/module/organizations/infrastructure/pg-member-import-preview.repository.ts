import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import type { IMemberImportPreviewRepository } from '../domain/repositories/member-import-preview.repository';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import type { MemberImportRow } from '../domain/use-cases/member-import-preview.use-case';
import { PgTransaction } from './pg-transaction';
import { REGISTRATION_POOL } from './registration-pool.token';

interface PreviewRow {
  id: string;
  rows: MemberImportRow[];
  expires_at: Date;
}

function preview({ id, rows, expires_at: expiresAt }: PreviewRow) {
  return { id, rows, total: rows.length, expiresAt: expiresAt.toISOString() };
}

@Injectable()
export class PgMemberImportPreviewRepository implements IMemberImportPreviewRepository {
  constructor(@Inject(REGISTRATION_POOL) private readonly pool: Pool | null) {}

  async create(transaction: RegistrationTransaction, organizationId: string, id: string, rows: MemberImportRow[]) {
    const { rows: [created] } = await PgTransaction.clientFor(transaction).query<PreviewRow>(
      `INSERT INTO member_import_previews (organization_id, id, rows, expires_at)
       VALUES ($1, $2, $3, clock_timestamp() + interval '24 hours')
       RETURNING id, rows, expires_at`,
      [organizationId, id, JSON.stringify(rows)],
    );
    return preview(created);
  }

  async find(transaction: RegistrationTransaction, organizationId: string, id: string) {
    const { rows: [existing] } = await PgTransaction.clientFor(transaction).query<PreviewRow>(
      `SELECT id, rows, expires_at FROM member_import_previews
       WHERE organization_id = $1 AND id = $2 AND expires_at > clock_timestamp()`,
      [organizationId, id],
    );
    return existing ? preview(existing) : null;
  }

  async deleteExpired(): Promise<void> {
    await this.pool?.query('DELETE FROM member_import_previews WHERE expires_at <= statement_timestamp()');
  }
}
