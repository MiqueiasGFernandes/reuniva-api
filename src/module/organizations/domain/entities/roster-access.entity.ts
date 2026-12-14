import { RosterAccessAction, RosterCapability, RosterOperation } from '../use-cases/roster-access.commands';

export class RosterAccessEntity {
  constructor(private readonly capabilities: readonly RosterCapability[]) {}

  requiresMaintenanceChange(action: RosterAccessAction): boolean {
    const hasMaintenance = this.capabilities.includes(RosterCapability.Maintenance);
    return action === RosterAccessAction.Grant ? !hasMaintenance : hasMaintenance;
  }

  allows(operation: RosterOperation): boolean {
    return this.capabilities.includes(RosterCapability.Maintenance)
      || (operation === RosterOperation.Read && this.capabilities.includes(RosterCapability.Read));
  }
}
