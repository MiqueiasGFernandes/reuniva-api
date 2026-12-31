BEGIN;

CREATE TABLE roster_entries (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id uuid NOT NULL,
    member_id uuid NOT NULL,
    entered_by_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    entered_at timestamptz NOT NULL,
    exited_at timestamptz CHECK (exited_at >= entered_at),
    FOREIGN KEY (organization_id, member_id) REFERENCES member_records(organization_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX roster_entries_one_active_member_idx
    ON roster_entries (organization_id, member_id) WHERE exited_at IS NULL;

COMMIT;
