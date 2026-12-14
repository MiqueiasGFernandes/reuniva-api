import { readFile } from 'node:fs/promises';
import { startRosterAccessE2e } from './roster-access.fixture';

export async function startFirstAdministratorE2e() {
  const context = await startRosterAccessE2e({ realDesignation: true });
  try {
    await context.pool.query(await readFile('database/migrations/005_create_first_administrators.sql', 'utf8'));
    await context.pool.query('DELETE FROM organization_memberships WHERE is_administrator');
    const confirm = (organizationId = context.churchA, authorization = context.adminA.authorization, body: unknown = { confirm: true }) => fetch(
      `${context.url}/api/v1/organization-registrations/${organizationId}/complete`, {
        method: 'POST', headers: { Authorization: authorization, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    const audit = (organizationId = context.churchA, authorization = context.adminA.authorization) => fetch(
      `${context.url}/api/v1/organizations/${organizationId}/first-administrator/audit`, { headers: { Authorization: authorization } });
    return { ...context, confirm, audit };
  } catch (error) { await context.close(); throw error; }
}
