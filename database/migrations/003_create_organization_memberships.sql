BEGIN;

CREATE TABLE organization_memberships (
    id uuid PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    is_administrator boolean NOT NULL DEFAULT false,
    started_at timestamptz NOT NULL,
    ended_at timestamptz,
    CONSTRAINT organization_memberships_end_after_start CHECK (
        ended_at IS NULL OR ended_at >= started_at
    )
);

CREATE UNIQUE INDEX organization_memberships_active_unique_idx
    ON organization_memberships (organization_id, account_id)
    WHERE ended_at IS NULL;

COMMIT;
