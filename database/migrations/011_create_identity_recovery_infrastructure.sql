BEGIN;

CREATE TABLE identity_recovery_delivery_jobs (
    id uuid PRIMARY KEY,
    account_id uuid REFERENCES identity_accounts(id) ON DELETE CASCADE,
    key_version integer CHECK (key_version IS NULL OR key_version BETWEEN 1 AND 2147483647),
    state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'processing', 'delivered', 'cancelled', 'failed')),
    attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
    available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    lease_until timestamptz,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT identity_recovery_jobs_account_key_version CHECK ((account_id IS NULL) = (key_version IS NULL)),
    CONSTRAINT identity_recovery_jobs_lease_state CHECK (
        (state = 'processing' AND lease_until IS NOT NULL)
        OR (state <> 'processing' AND lease_until IS NULL)
    ),
    CONSTRAINT identity_recovery_jobs_updated_at CHECK (updated_at >= created_at)
);

CREATE UNIQUE INDEX identity_recovery_jobs_one_live_account_idx
    ON identity_recovery_delivery_jobs (account_id)
    WHERE account_id IS NOT NULL AND state IN ('pending', 'processing');
CREATE INDEX identity_recovery_jobs_pending_idx
    ON identity_recovery_delivery_jobs (available_at, created_at)
    WHERE state = 'pending';
CREATE INDEX identity_recovery_jobs_leased_idx
    ON identity_recovery_delivery_jobs (lease_until)
    WHERE state = 'processing';
CREATE INDEX identity_recovery_jobs_retention_idx
    ON identity_recovery_delivery_jobs (updated_at)
    WHERE state IN ('delivered', 'cancelled', 'failed');

CREATE TABLE identity_recovery_rate_limits (
    operation text NOT NULL CHECK (operation IN ('request', 'completion')),
    source_digest bytea NOT NULL CHECK (octet_length(source_digest) = 32),
    window_started_at timestamptz NOT NULL,
    attempts smallint NOT NULL CHECK (
        (operation = 'request' AND attempts BETWEEN 1 AND 5)
        OR (operation = 'completion' AND attempts BETWEEN 1 AND 30)
    ),
    PRIMARY KEY (operation, source_digest, window_started_at)
);
CREATE INDEX identity_recovery_rate_limits_retention_idx
    ON identity_recovery_rate_limits (window_started_at);

COMMIT;
