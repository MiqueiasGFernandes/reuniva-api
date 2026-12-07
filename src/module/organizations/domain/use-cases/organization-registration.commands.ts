export interface OrganizationDetailsInput {
  name: string;
  municipality: string;
  stateCode: string;
  email: string;
  phone: string;
}

export interface SubmitOrganizationRegistrationCommand {
  authorization?: string;
  idempotencyKey?: string;
  input: {
    organization: OrganizationDetailsInput;
    acceptedTerms: boolean;
  };
}

export interface CorrectOrganizationRegistrationDetailsCommand {
  organizationId: string;
  input: OrganizationDetailsInput;
  authorization?: string;
}
