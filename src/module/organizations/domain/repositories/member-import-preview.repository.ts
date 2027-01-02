import type { MemberImportPreview, MemberImportRow } from '../use-cases/member-import-preview.use-case';
import type { RegistrationTransaction } from './registration-transaction';

export const MEMBER_IMPORT_PREVIEWS = Symbol('MEMBER_IMPORT_PREVIEWS');

export interface IMemberImportPreviewRepository {
  create(transaction: RegistrationTransaction, organizationId: string, id: string, rows: MemberImportRow[]): Promise<MemberImportPreview>;
  find(transaction: RegistrationTransaction, organizationId: string, id: string): Promise<MemberImportPreview | null>;
}
