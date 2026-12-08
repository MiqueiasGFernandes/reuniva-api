BEGIN;

CREATE TABLE identity_accounts (
    id uuid PRIMARY KEY,
    email text NOT NULL CHECK (btrim(email) <> ''),
    password_hash text NOT NULL CHECK (btrim(password_hash) <> ''),
    state text NOT NULL CHECK (state IN ('active', 'closed')),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    CONSTRAINT identity_accounts_normalized_email CHECK (email = lower(btrim(email))),
    CONSTRAINT identity_accounts_updated_at CHECK (updated_at >= created_at)
);

CREATE UNIQUE INDEX identity_accounts_email_unique_idx ON identity_accounts (lower(email));

CREATE TABLE identity_sessions (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    CONSTRAINT identity_sessions_lifetime CHECK (expires_at - created_at = interval '24 hours'),
    CONSTRAINT identity_sessions_revocation CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX identity_sessions_account_active_idx ON identity_sessions (account_id) WHERE revoked_at IS NULL;

CREATE TABLE identity_recovery_tokens (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    invalidated_at timestamptz,
    CONSTRAINT identity_recovery_tokens_lifetime CHECK (expires_at - created_at = interval '30 minutes'),
    CONSTRAINT identity_recovery_tokens_single_terminal_state CHECK (NOT (consumed_at IS NOT NULL AND invalidated_at IS NOT NULL)),
    CONSTRAINT identity_recovery_tokens_terminal_time CHECK (
        (consumed_at IS NULL OR consumed_at >= created_at)
        AND (invalidated_at IS NULL OR invalidated_at >= created_at)
    )
);

CREATE UNIQUE INDEX identity_recovery_tokens_one_active_per_account_idx ON identity_recovery_tokens (account_id) WHERE consumed_at IS NULL AND invalidated_at IS NULL;

COMMIT;
