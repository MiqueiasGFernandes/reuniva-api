import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { MemberImportError } from '../../domain/exceptions/member-import.error';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { MEMBER_IMPORT_PREVIEWS, type IMemberImportPreviewRepository } from '../../domain/repositories/member-import-preview.repository';
import type { ICreateMemberImportPreviewUseCase, IGetMemberImportPreviewUseCase, MemberImportRequest } from '../../domain/use-cases/member-import-preview.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { MEMBER_IMPORT_SPREADSHEET, type IMemberImportSpreadsheetPort } from '../ports/member-import-spreadsheet.port';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

@Injectable()
export class CreateMemberImportPreviewUseCase implements ICreateMemberImportPreviewUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_IMPORT_PREVIEWS) private readonly previews: IMemberImportPreviewRepository,
    @Inject(MEMBER_IMPORT_SPREADSHEET) private readonly spreadsheet: IMemberImportSpreadsheetPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute({ organizationId, authorization, file }: MemberImportRequest & { file?: Buffer }) {
    const preview = await this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async transaction => {
        if (!file?.length) throw new MemberImportError();
        const rows = await this.spreadsheet.read(file);
        return this.previews.create(transaction, organizationId, randomUUID(), rows);
      },
    );
    this.logger.log({
      context: CreateMemberImportPreviewUseCase.name,
      event: 'member_import_preview_created',
      message: 'Prévia de importação de membros criada.',
    });
    return preview;
  }
}

@Injectable()
export class GetMemberImportPreviewUseCase implements IGetMemberImportPreviewUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_IMPORT_PREVIEWS) private readonly previews: IMemberImportPreviewRepository,
  ) {}

  execute({ organizationId, authorization, importId }: MemberImportRequest & { importId: string }) {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async transaction => {
        const preview = await this.previews.find(transaction, organizationId, importId);
        if (!preview) throw new RosterAccessError('notFound');
        return preview;
      },
    );
  }
}
