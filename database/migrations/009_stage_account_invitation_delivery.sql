BEGIN;

ALTER TABLE identity_account_invitations
    ADD COLUMN reserved_until timestamptz,
    ADD COLUMN published_at timestamptz;

UPDATE identity_account_invitations SET published_at = created_at;

ALTER TABLE identity_account_invitations
    ADD CONSTRAINT invitation_reservation_window
        CHECK (reserved_until IS NULL OR (reserved_until > created_at AND reserved_until <= expires_at)),
    ADD CONSTRAINT invitation_publication_required_for_consumption
        CHECK (consumed_at IS NULL OR published_at IS NOT NULL);

CREATE UNIQUE INDEX identity_account_invitations_one_reservation
    ON identity_account_invitations (email)
    WHERE published_at IS NULL AND invalidated_at IS NULL AND reserved_until IS NOT NULL;

COMMIT;
