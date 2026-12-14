export interface IDesignateFirstAdministratorUseCase {
  execute(organizationId: string, authorization?: string): Promise<{ organizationId: string; status: 'completed' }>;
}
