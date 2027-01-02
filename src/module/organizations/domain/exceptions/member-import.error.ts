import { ProblemError } from '../../../../domain/exceptions/problem-error';

export class MemberImportError extends ProblemError {
  constructor() {
    super({
      type: 'urn:reuniva:problems:invalid-member-import',
      title: 'Invalid spreadsheet',
      status: 400,
      detail: 'Provide one XLSX worksheet with Nome, E-mail and Telefone columns and up to 1000 data rows.',
    });
  }
}
