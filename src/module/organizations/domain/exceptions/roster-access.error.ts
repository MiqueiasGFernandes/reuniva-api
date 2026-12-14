import { ProblemError } from '../../../../domain/exceptions/problem-error';

const rosterAccessProblems = {
  unauthorized: { status: 401, title: 'Unauthorized', detail: 'Authentication is required.' },
  notFound: { status: 404, title: 'Not Found', detail: 'Resource not found.' },
} as const;

export class RosterAccessError extends ProblemError {
  constructor(reason: keyof typeof rosterAccessProblems) {
    super({ type: 'about:blank', ...rosterAccessProblems[reason] });
  }
}
