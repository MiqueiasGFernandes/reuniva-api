export interface MemberImportRow {
  rowNumber: number;
  name: string | null;
  email: string | null;
  phone: string | null;
}

export interface MemberImportPreview {
  id: string;
  expiresAt: string;
  total: number;
  rows: MemberImportRow[];
}

export interface MemberImportRequest {
  organizationId: string;
  authorization?: string;
}

export interface ICreateMemberImportPreviewUseCase {
  execute(command: MemberImportRequest & { file?: Buffer }): Promise<MemberImportPreview>;
}

export interface IGetMemberImportPreviewUseCase {
  execute(command: MemberImportRequest & { importId: string }): Promise<MemberImportPreview>;
}
