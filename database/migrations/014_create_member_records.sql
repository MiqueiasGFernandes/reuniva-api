BEGIN;

CREATE TABLE member_records (
    organization_id uuid NOT NULL REFERENCES organization_registrations(organization_id) ON DELETE RESTRICT,
    id uuid NOT NULL,
    name varchar(200) NOT NULL CHECK (btrim(name) <> ''),
    email varchar(254) NOT NULL CHECK (btrim(email) <> ''),
    phone varchar(40) NOT NULL CHECK (btrim(phone) <> ''),
    PRIMARY KEY (organization_id, id)
);

CREATE TABLE member_creation_audit (
    organization_id uuid NOT NULL,
    member_id uuid NOT NULL,
    actor_account_id uuid NOT NULL REFERENCES identity_accounts(id) ON DELETE RESTRICT,
    action text NOT NULL DEFAULT 'create' CHECK (action = 'create'),
    occurred_at timestamptz NOT NULL,
    PRIMARY KEY (organization_id, member_id),
    FOREIGN KEY (organization_id, member_id) REFERENCES member_records(organization_id, id) ON DELETE RESTRICT
);

COMMIT;
