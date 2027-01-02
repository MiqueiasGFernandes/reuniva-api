import { PgMemberImportPreviewRepository } from '../../../src/module/organizations/infrastructure/pg-member-import-preview.repository';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { startRosterAccessE2e } from '../../setup/roster-access.fixture';

const workbook = readFileSync('tests/fixtures/member-import-synthetic.xlsx');
const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('member import preview', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  const imports = (church: string) => `${context.url}/api/v1/organizations/${church}/member-imports`;
  async function maintenance(method: 'PUT' | 'DELETE', church = context.churchA) {
    const [admin, secretary] = church === context.churchA
      ? [context.adminA, context.secretary] : [context.adminB, context.secretaryB];
    const response = await fetch(
      `${context.url}/api/v1/organizations/${church}/roster-access/${secretary.accountId}/maintenance`,
      { method, headers: { Authorization: admin.authorization } },
    );
    expect(response.status).toBe(204);
  }

  function upload(authorization: string, data: Uint8Array = workbook) {
    const body = new FormData();
    body.append('file', new Blob([Uint8Array.from(data)], { type: contentType }), 'membros.xlsx');
    return fetch(imports(context.churchA), { method: 'POST', headers: { Authorization: authorization }, body });
  }

  it('previews ten rows without writing members and hides previews across churches and after revocation or expiry', async () => {
    const { churchA, churchB, pool, reader, secretary, secretaryB } = context;
    await maintenance('PUT');
    await maintenance('PUT', churchB);
    await pool.query(
      `WITH member AS (
         INSERT INTO member_records (organization_id, id, name, email, phone)
         VALUES ($1, gen_random_uuid(), 'Pessoa no rol', 'ativa@example.test', '123') RETURNING id
       )
       INSERT INTO roster_entries (organization_id, member_id, entered_by_account_id, entered_at)
       SELECT $1, id, $2, now() FROM member`, [churchA, secretary.accountId],
    );
    const activeRoster = async () => (await pool.query(
      'SELECT * FROM roster_entries WHERE organization_id = $1 AND exited_at IS NULL', [churchA],
    )).rows;
    const before = await activeRoster();
    expect((await upload('')).status).toBe(401);
    expect((await upload(reader.authorization)).status).toBe(404);
    expect((await upload(secretary.authorization, Buffer.from('invalid'))).status).toBe(400);
    const uploaded = await upload(secretary.authorization);
    expect(uploaded.status).toBe(201);
    expect(uploaded.headers.get('cache-control')).toBe('no-store');
    const result = await uploaded.json();
    expect(result.total).toBe(10);
    expect(result.rows).toHaveLength(10);
    expect(result.rows[0]).toEqual({
      rowNumber: 2, name: 'Pessoa Sintética 1', email: 'pessoa1@example.test', phone: '00101',
    });
    expect(uploaded.headers.get('location')).toBe(new URL(`${imports(churchA)}/${result.id}`).pathname);
    const read = (church: string, authorization: string) =>
      fetch(`${imports(church)}/${result.id}`, { headers: { Authorization: authorization } });
    expect(await (await read(churchA, secretary.authorization)).json()).toEqual(result);
    expect((await read(churchA, secretaryB.authorization)).status).toBe(404);
    expect((await read(churchB, secretaryB.authorization)).status).toBe(404);
    expect((await fetch(`${imports(churchB)}/${randomUUID()}`, {
      headers: { Authorization: secretaryB.authorization },
    })).status).toBe(404);
    await maintenance('DELETE');
    expect((await read(churchA, secretary.authorization)).status).toBe(404);
    await maintenance('PUT');
    await pool.query("UPDATE member_import_previews SET expires_at = now() - interval '1 second'");
    expect((await read(churchA, secretary.authorization)).status).toBe(404);
    await new PgMemberImportPreviewRepository(pool).deleteExpired();
    expect((await pool.query('SELECT id FROM member_import_previews')).rows).toEqual([]);
    expect(await activeRoster()).toEqual(before);
    expect((await pool.query('SELECT count(*)::int AS total FROM member_records')).rows).toEqual([{ total: 1 }]);
  });
});
