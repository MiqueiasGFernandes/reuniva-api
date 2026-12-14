BEGIN;

CREATE TABLE organization_first_administrators (
    organization_id uuid PRIMARY KEY REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    actor_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    target_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    membership_id uuid NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT,
    action text NOT NULL CHECK (action = 'first-administrator-designated'),
    occurred_at timestamptz NOT NULL,
    CONSTRAINT first_administrator_same_account CHECK (actor_account_id = target_account_id)
);

COMMIT;
