export interface ICompleteOrganizationRegistrationUseCase {
  execute(accountId: string, organizationId: string): Promise<boolean>;
}
