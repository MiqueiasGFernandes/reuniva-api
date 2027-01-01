BEGIN;

ALTER TABLE roster_entries
    ADD COLUMN exited_by_account_id uuid REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    ADD CONSTRAINT roster_exit_requires_actor
        CHECK ((exited_at IS NULL) = (exited_by_account_id IS NULL));

COMMIT;
