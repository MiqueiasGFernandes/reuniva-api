BEGIN;

CREATE TABLE identity_account_invitations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL CHECK (email <> '' AND email = lower(btrim(email))),
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at - created_at = interval '24 hours'),
    consumed_at timestamptz CHECK (consumed_at >= created_at AND consumed_at < expires_at),
    invalidated_at timestamptz CHECK (invalidated_at >= created_at AND invalidated_at < expires_at),
    account_id uuid REFERENCES identity_accounts(id) ON DELETE CASCADE,
    CHECK (consumed_at IS NULL OR invalidated_at IS NULL),
    CHECK ((consumed_at IS NULL) = (account_id IS NULL))
);

CREATE INDEX identity_account_invitations_pending_email_idx
    ON identity_account_invitations (email) WHERE consumed_at IS NULL AND invalidated_at IS NULL;

CREATE INDEX identity_account_invitations_terminal_at_idx
    ON identity_account_invitations ((coalesce(consumed_at, invalidated_at, expires_at)));

COMMIT;
