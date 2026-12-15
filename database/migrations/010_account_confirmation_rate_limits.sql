BEGIN;

CREATE TABLE identity_account_confirmation_rate_limits (
    ip_digest bytea NOT NULL,
    window_started_at timestamptz NOT NULL,
    attempts smallint NOT NULL CHECK (attempts BETWEEN 1 AND 30),
    PRIMARY KEY (ip_digest, window_started_at)
);

COMMIT;
