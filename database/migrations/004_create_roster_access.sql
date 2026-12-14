BEGIN;

CREATE TABLE roster_permissions (
    membership_id uuid NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT,
    capability text NOT NULL CHECK (capability IN ('read', 'maintenance')),
    PRIMARY KEY (membership_id, capability)
);

CREATE TABLE roster_access_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    actor_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    target_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    action text NOT NULL CHECK (action IN ('grant', 'revoke')),
    capability text NOT NULL CHECK (capability IN ('read', 'maintenance')),
    occurred_at timestamptz NOT NULL
);

CREATE INDEX roster_access_audit_page_idx
    ON roster_access_audit (organization_id, occurred_at DESC, id DESC);

COMMIT;
