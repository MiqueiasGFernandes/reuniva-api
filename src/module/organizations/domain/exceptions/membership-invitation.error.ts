import { ProblemError } from '../../../../domain/exceptions/problem-error';

const problems = {
  unauthorized: { status: 401, title: 'Unauthorized', detail: 'Authentication is required.' },
  badRequest: { status: 400, title: 'Bad Request', detail: 'The invitation request is invalid.' },
  notFound: { status: 404, title: 'Not Found', detail: 'Resource not found.' },
  conflict: { status: 409, title: 'Conflict', detail: 'The invitation cannot be processed in its current state.' },
  deliveryFailed: { status: 503, title: 'Service Unavailable', detail: 'The invitation could not be delivered. Please try again.' },
} as const;

export class MembershipInvitationError extends ProblemError {
  constructor(reason: keyof typeof problems) {
    super({ type: 'about:blank', ...problems[reason] });
  }
}
