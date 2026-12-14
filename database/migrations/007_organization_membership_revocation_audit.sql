BEGIN;

ALTER TABLE roster_access_audit
    ALTER COLUMN capability DROP NOT NULL,
    DROP CONSTRAINT roster_access_audit_action_check,
    DROP CONSTRAINT roster_access_audit_actor_check,
    ADD CONSTRAINT roster_access_audit_event_check CHECK (
        (action = 'membership_revoked' AND actor_account_id IS NOT NULL AND capability IS NULL)
        OR (action = 'membership_end' AND actor_account_id IS NULL AND capability IS NOT NULL)
        OR (action IN ('grant', 'revoke') AND actor_account_id IS NOT NULL AND capability IS NOT NULL)
    );

COMMIT;
