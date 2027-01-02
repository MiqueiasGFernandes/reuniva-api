BEGIN;

CREATE TABLE member_import_previews (
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    id uuid NOT NULL,
    rows jsonb NOT NULL CHECK (jsonb_typeof(rows) = 'array'),
    expires_at timestamptz NOT NULL,
    PRIMARY KEY (organization_id, id)
);

CREATE INDEX member_import_previews_expiration_idx ON member_import_previews (expires_at);

COMMIT;
