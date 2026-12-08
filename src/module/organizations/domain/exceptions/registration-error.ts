import { ProblemError } from '../../../../domain/exceptions/problem-error';

const registrationProblems = {
	UNAUTHORIZED: [401, 'Unauthorized', 'Authentication is required'],
	REGISTRATION_NOT_FOUND: [404, 'Not Found', 'Registration unavailable'],
	REGISTRATION_EXPIRED: [409, 'Conflict', 'Registration expired'],
	REGISTRATION_ALREADY_COMPLETED: [409, 'Conflict', 'Registration already completed'],
	IDEMPOTENCY_CONFLICT: [409, 'Conflict', 'Idempotency key is in use'],
	DESIGNATION_REJECTED: [403, 'Forbidden', 'Designation rejected'],
} as const;

export class RegistrationError extends ProblemError {
	constructor(
		readonly code:
			| "UNAUTHORIZED"
			| "REGISTRATION_NOT_FOUND"
			| "REGISTRATION_EXPIRED"
			| "REGISTRATION_ALREADY_COMPLETED"
			| "IDEMPOTENCY_CONFLICT"
			| "DESIGNATION_REJECTED",
	) {
		const [status, title, detail] = registrationProblems[code];
		super({
			type: `urn:reuniva:problems:${code.toLowerCase().replaceAll('_', '-')}`,
			title,
			status,
			detail,
			extensions: { code },
		});
	}
}
