import { Controller, Get, Header, Headers, Param, ParseUUIDPipe, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_MEMBER_IMPORT_FILE_BYTES } from '../application/ports/member-import-spreadsheet.port';
import { CreateMemberImportPreviewUseCase, GetMemberImportPreviewUseCase } from '../application/use-cases/member-import-preview.use-case';

@Controller('organizations/:organizationId/member-imports')
export class MemberImportPreviewController {
  constructor(
    private readonly createPreview: CreateMemberImportPreviewUseCase,
    private readonly getPreview: GetMemberImportPreviewUseCase,
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: MAX_MEMBER_IMPORT_FILE_BYTES, files: 1, fields: 0, parts: 2 },
  }))
  async create(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Res({ passthrough: true }) response: { setHeader(name: string, value: string): void },
  ) {
    const preview = await this.createPreview.execute({ organizationId, authorization, file: file?.buffer });
    response.setHeader('Location', `/api/v1/organizations/${organizationId}/member-imports/${preview.id}`);
    return preview;
  }

  @Get(':importId')
  @Header('Cache-Control', 'no-store')
  get(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('importId', ParseUUIDPipe) importId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.getPreview.execute({ organizationId, importId, authorization });
  }
}
