import type { MemberImportRow } from '../../domain/use-cases/member-import-preview.use-case';

export const MEMBER_IMPORT_SPREADSHEET = Symbol('MEMBER_IMPORT_SPREADSHEET');
export const MAX_MEMBER_IMPORT_FILE_BYTES = 1024 * 1024;

export interface IMemberImportSpreadsheetPort {
  read(file: Buffer): Promise<MemberImportRow[]>;
}
