import {
  REGISTRATION_COMPLETION_STRATEGIES,
  ExpireRegistrationOnCompletionStrategy,
  RejectRegistrationCompletionStrategy,
  SuccessfulRegistrationCompletionStrategy,
  type RegistrationCompletionStrategies,
} from './registration-completion.strategy';

export const registrationCompletionProvider = {
  provide: REGISTRATION_COMPLETION_STRATEGIES,
  inject: [
    SuccessfulRegistrationCompletionStrategy,
    ExpireRegistrationOnCompletionStrategy,
  ],
  useFactory: (
    success: SuccessfulRegistrationCompletionStrategy,
    deadlineReached: ExpireRegistrationOnCompletionStrategy,
  ): RegistrationCompletionStrategies => ({
    true: success,
    'deadline-reached': deadlineReached,
    expired: new RejectRegistrationCompletionStrategy('REGISTRATION_EXPIRED'),
    completed: new RejectRegistrationCompletionStrategy('REGISTRATION_ALREADY_COMPLETED'),
    'designation-rejected': new RejectRegistrationCompletionStrategy('DESIGNATION_REJECTED'),
  }),
};
