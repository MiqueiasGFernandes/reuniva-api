BEGIN;

CREATE TABLE organization_membership_invitations (
    id uuid PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    email text NOT NULL CHECK (email <> '' AND email = lower(btrim(email))),
    inviter_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    grants_read boolean NOT NULL,
    grants_maintenance boolean NOT NULL,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    state text NOT NULL CHECK (state IN ('pending', 'active', 'failed', 'accepted', 'cancelled', 'superseded', 'expired')),
    idempotency_key varchar(256),
    delivery_ciphertext bytea,
    delivery_key_version integer CHECK (delivery_key_version IS NULL OR delivery_key_version > 0),
    delivery_started_at timestamptz,
    delivery_lease_until timestamptz,
    delivery_attempts integer NOT NULL DEFAULT 0 CHECK (delivery_attempts >= 0),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at - created_at = interval '168 hours'),
    terminal_at timestamptz,
    retention_until timestamptz,
    accepted_account_id uuid REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    membership_id uuid REFERENCES organization_memberships(id) ON DELETE SET NULL,
    CONSTRAINT organization_membership_invitation_has_permission CHECK (grants_read OR grants_maintenance),
    CONSTRAINT organization_membership_invitation_delivery_material CHECK (
        (idempotency_key IS NULL) = (delivery_ciphertext IS NULL)
        AND (delivery_ciphertext IS NULL) = (delivery_key_version IS NULL)
        AND (delivery_ciphertext IS NULL) = (delivery_started_at IS NULL)
        AND (state = 'pending' OR delivery_lease_until IS NULL)
    ),
    CONSTRAINT organization_membership_invitation_pending_delivery CHECK (
        (state = 'pending' AND idempotency_key IS NOT NULL)
        OR (state <> 'pending' AND delivery_ciphertext IS NULL AND idempotency_key IS NULL)
    ),
    CONSTRAINT organization_membership_invitation_terminal_retention CHECK (
        (state IN ('pending', 'active') AND terminal_at IS NULL AND retention_until IS NULL)
        OR (state IN ('failed', 'accepted', 'cancelled', 'superseded', 'expired')
            AND terminal_at IS NOT NULL AND retention_until = terminal_at + interval '7 days')
    ),
    CONSTRAINT organization_membership_invitation_acceptance CHECK (
        (state = 'accepted' AND accepted_account_id IS NOT NULL AND membership_id IS NOT NULL)
        OR (state <> 'accepted' AND accepted_account_id IS NULL AND membership_id IS NULL)
    )
);

CREATE UNIQUE INDEX organization_membership_invitations_one_active_per_email_idx
    ON organization_membership_invitations (organization_id, email)
    WHERE state = 'active';
CREATE UNIQUE INDEX organization_membership_invitations_one_pending_per_email_idx
    ON organization_membership_invitations (organization_id, email)
    WHERE state = 'pending';
CREATE INDEX organization_membership_invitations_expiry_idx
    ON organization_membership_invitations (expires_at)
    WHERE state = 'active';
CREATE INDEX organization_membership_invitations_retention_idx
    ON organization_membership_invitations (retention_until)
    WHERE retention_until IS NOT NULL;

CREATE TABLE organization_membership_invitation_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    invitation_id uuid NOT NULL,
    actor_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    target_account_id uuid REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    membership_id uuid REFERENCES organization_memberships(id) ON DELETE RESTRICT,
    action text NOT NULL CHECK (action IN (
        'invitation_issued', 'invitation_cancelled', 'invitation_superseded',
        'invitation_accepted', 'membership_left'
    )),
    occurred_at timestamptz NOT NULL,
    CONSTRAINT organization_membership_invitation_audit_event CHECK (
        (action IN ('invitation_accepted', 'membership_left') AND target_account_id IS NOT NULL AND membership_id IS NOT NULL)
        OR (action NOT IN ('invitation_accepted', 'membership_left') AND membership_id IS NULL)
    )
);

CREATE INDEX organization_membership_invitation_audit_page_idx
    ON organization_membership_invitation_audit (organization_id, occurred_at DESC, id DESC);

COMMIT;
