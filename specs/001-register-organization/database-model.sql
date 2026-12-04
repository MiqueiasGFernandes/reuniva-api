-- Modelo de referência da ORG-001 para uma base de desenvolvimento vazia.
BEGIN;

CREATE TABLE organization_registrations (
    requester_account_id text NOT NULL CHECK (btrim(requester_account_id) <> ''),
    idempotency_key uuid NOT NULL,
    organization_id uuid UNIQUE,
    state text NOT NULL,
    identified_at timestamptz,
    expires_at timestamptz,
    completed_at timestamptz,
    accepted_terms boolean,
    original_request_mac bytea CHECK (octet_length(original_request_mac) = 32),
    original_request_mac_key_version integer CHECK (original_request_mac_key_version > 0),
    name text CHECK (btrim(name) <> ''),
    municipality text CHECK (btrim(municipality) <> ''),
    state_code text CHECK (state_code IN (
        'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
        'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
        'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
    )),
    email text CHECK (btrim(email) <> ''),
    phone text CHECK (btrim(phone) <> ''),

    PRIMARY KEY (requester_account_id, idempotency_key),
    CONSTRAINT organization_registration_state CHECK (state IN ('pending', 'completed', 'expired')),
    CONSTRAINT organization_registration_data CHECK (
        (
            state = 'expired'
            AND num_nonnulls(
                organization_id, identified_at, expires_at, completed_at, accepted_terms,
                name, municipality, state_code, email, phone,
                original_request_mac, original_request_mac_key_version
            ) = 0
        )
        OR (
            state IN ('pending', 'completed')
            AND num_nonnulls(
                organization_id, identified_at, expires_at,
                name, municipality, state_code, email, phone,
                original_request_mac, original_request_mac_key_version
            ) = 10
            AND accepted_terms IS TRUE
            AND expires_at - identified_at = interval '720 hours'
            AND (
                (state = 'pending' AND completed_at IS NULL)
                OR (
                    state = 'completed' AND completed_at IS NOT NULL
                    AND completed_at >= identified_at AND completed_at < expires_at
                )
            )
        )
    )
);

CREATE INDEX organization_registrations_pending_expiry_idx
    ON organization_registrations (expires_at)
    WHERE state = 'pending';

COMMIT;
