export class RegistrationError extends Error {
	constructor(
		readonly code:
			| "UNAUTHORIZED"
			| "REGISTRATION_NOT_FOUND"
			| "REGISTRATION_EXPIRED"
			| "REGISTRATION_ALREADY_COMPLETED"
			| "IDEMPOTENCY_CONFLICT"
			| "DESIGNATION_REJECTED",
	) {
		super(code);
	}
}
