export enum RosterCapability {
  Read = 'read',
  Maintenance = 'maintenance',
}

export enum RosterOperation {
  Read = 'read',
  Write = 'write',
}

export enum RosterAccessAction {
  Grant = 'grant',
  Revoke = 'revoke',
}

export interface ChangeRosterMaintenanceCommand {
  organizationId: string;
  targetAccountId: string;
  authorization?: string;
}

export interface ListRosterAccessAuditCommand {
  organizationId: string;
  authorization?: string;
  cursor?: string;
}

export interface RosterAccessAuditEvent {
  organizationId: string;
  actorAccountId: string;
  targetAccountId: string;
  action: RosterAccessAction;
  capability: RosterCapability;
  occurredAt: number;
}


export interface RosterMembership {
  id: string;
  isAdministrator: boolean;
}
