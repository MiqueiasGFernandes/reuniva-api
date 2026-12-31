BEGIN;

CREATE TABLE member_correction_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id uuid NOT NULL,
    member_id uuid NOT NULL,
    actor_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    action text NOT NULL DEFAULT 'correct' CHECK (action = 'correct'),
    occurred_at timestamptz NOT NULL,
    FOREIGN KEY (organization_id, member_id) REFERENCES member_records(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX member_correction_audit_member_idx ON member_correction_audit (organization_id, member_id);

COMMIT;
