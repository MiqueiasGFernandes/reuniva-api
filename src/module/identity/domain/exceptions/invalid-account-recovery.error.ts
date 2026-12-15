import { ProblemError } from '../../../../domain/exceptions/problem-error';

export class InvalidAccountRecoveryError extends ProblemError {
  constructor() {
    super({
      type: 'urn:reuniva:problems:invalid-account-recovery',
      title: 'Link de recuperação indisponível',
      status: 400,
      detail: 'O link de recuperação é inválido ou expirou. Solicite um novo link e tente novamente.',
    });
  }
}
