BEGIN;

ALTER TABLE roster_access_audit
    ALTER COLUMN actor_account_id DROP NOT NULL,
    DROP CONSTRAINT roster_access_audit_action_check,
    ADD CONSTRAINT roster_access_audit_action_check CHECK (action IN ('grant', 'revoke', 'membership_end')),
    ADD CONSTRAINT roster_access_audit_actor_check CHECK (
        (action = 'membership_end' AND actor_account_id IS NULL)
        OR (action IN ('grant', 'revoke') AND actor_account_id IS NOT NULL)
    );

COMMIT;
