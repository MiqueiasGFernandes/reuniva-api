import { ProblemError } from '../../../../domain/exceptions/problem-error';

export class InvalidRegistration extends ProblemError {
  constructor(readonly fields: string[]) {
    super({
      type: 'urn:reuniva:problems:validation-error',
      title: 'Invalid request',
      status: 400,
      detail: 'Invalid registration data',
      extensions: { code: 'VALIDATION_ERROR', fields },
    });
  }
}
