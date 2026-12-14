export enum FirstAdministratorAction {
  Designated = 'first-administrator-designated',
}

export interface FirstAdministratorAudit {
  organizationId: string;
  actorAccountId: string;
  targetAccountId: string;
  action: FirstAdministratorAction;
  occurredAt: number;
}

export interface IViewFirstAdministratorAuditUseCase {
  execute(command: { organizationId: string; authorization?: string }): Promise<FirstAdministratorAudit>;
}
