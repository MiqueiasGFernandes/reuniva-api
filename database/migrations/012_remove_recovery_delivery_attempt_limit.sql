BEGIN;

ALTER TABLE identity_recovery_delivery_jobs
    DROP CONSTRAINT identity_recovery_delivery_jobs_attempts_check,
    ALTER COLUMN attempts TYPE integer,
    ADD CHECK (attempts >= 0);

COMMIT;
