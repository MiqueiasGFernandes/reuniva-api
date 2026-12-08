import { ProblemError } from '../../../../domain/exceptions/problem-error';

export class InvalidCredentialsError extends ProblemError {
  constructor() {
    super({
      type: 'urn:reuniva:problems:unauthorized',
      title: 'Unauthorized',
      status: 401,
      detail: 'Invalid credentials',
      extensions: { code: 'UNAUTHORIZED' },
    });
  }
}
