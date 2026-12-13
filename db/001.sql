BEGIN;
CREATE TABLE IF NOT EXISTS companies(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL);
CREATE TABLE IF NOT EXISTS sites(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company uuid NOT NULL REFERENCES companies,
 slug text NOT NULL UNIQUE, name text NOT NULL, zone text NOT NULL DEFAULT 'Asia/Nicosia',
 gate text NOT NULL DEFAULT 'Personel kapısı', policy jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS departments(
 site uuid REFERENCES sites, id uuid DEFAULT gen_random_uuid(), label text NOT NULL,
 PRIMARY KEY(site,id), UNIQUE(site,label)
);
CREATE TABLE IF NOT EXISTS accounts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), login text UNIQUE NOT NULL, secret text NOT NULL
);
CREATE TABLE IF NOT EXISTS members(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account uuid NOT NULL REFERENCES accounts, site uuid NOT NULL REFERENCES sites,
 dept uuid, role text NOT NULL CHECK(role IN ('platform','admin','hr','lead','gate','prepare','approve','worker')),
 name text NOT NULL, enabled boolean NOT NULL DEFAULT TRUE, FOREIGN KEY(site,dept) REFERENCES departments,
 CHECK(role <> 'lead' OR dept IS NOT NULL), UNIQUE(site,id), UNIQUE(site,account,role)
);
CREATE TABLE IF NOT EXISTS sessions(
 token text PRIMARY KEY, member uuid NOT NULL REFERENCES members, expires timestamptz NOT NULL
);
-- Scoped domain records: references cannot cross site boundaries.
CREATE TABLE IF NOT EXISTS records(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), site uuid NOT NULL REFERENCES sites, dept uuid, worker uuid, parent uuid,
 kind text NOT NULL CHECK(kind IN ('profile','document','bank','request','shift','application','offer','assignment','event','exception','sheet','change','dispute','rule','period','pay','batch','transfer','result','notice','difference','audit','privacy')),
 state text NOT NULL, data jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 UNIQUE(site,id), FOREIGN KEY(site,dept) REFERENCES departments, FOREIGN KEY(site,worker) REFERENCES members(site,id),
 FOREIGN KEY(site,parent) REFERENCES records(site,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS scoped_records ON records(site,kind,state,created DESC);
CREATE INDEX IF NOT EXISTS scoped_worker ON records(site,worker,kind);
CREATE INDEX IF NOT EXISTS scoped_parent ON records(site,parent);
CREATE UNIQUE INDEX IF NOT EXISTS one_profile ON records(site,kind,worker) WHERE kind IN ('profile','bank');
CREATE UNIQUE INDEX IF NOT EXISTS one_application ON records(site,parent,worker) WHERE kind='application';
CREATE UNIQUE INDEX IF NOT EXISTS one_open_offer ON records(site,parent) WHERE kind='offer' AND state='sent';
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON records(site,parent,worker) WHERE kind='assignment' AND state='active';
CREATE UNIQUE INDEX IF NOT EXISTS one_slot ON records(site,parent,(data->>'seat')) WHERE kind='assignment' AND state='active';
CREATE UNIQUE INDEX IF NOT EXISTS one_scan ON records(site,parent,state) WHERE kind='event';
CREATE UNIQUE INDEX IF NOT EXISTS one_sheet ON records(site,parent) WHERE kind IN ('sheet','pay');
CREATE UNIQUE INDEX IF NOT EXISTS one_notice ON records(site,worker,(data->>'key')) WHERE kind='notice';
CREATE UNIQUE INDEX IF NOT EXISTS one_payment ON records(site,parent) WHERE kind='transfer' AND state NOT IN ('retry','void');
CREATE UNIQUE INDEX IF NOT EXISTS one_ref ON records((data->>'ref')) WHERE kind='transfer';
CREATE UNIQUE INDEX IF NOT EXISTS result_once ON records(site,(data->>'digest')) WHERE kind='result';
CREATE OR REPLACE FUNCTION ev_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.kind IN ('event','audit','change','result') THEN RAISE EXCEPTION 'Immutable record'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE OR REPLACE TRIGGER append_only BEFORE UPDATE OR DELETE ON records FOR EACH ROW EXECUTE FUNCTION ev_append_only();
CREATE TABLE IF NOT EXISTS vault(
 site uuid NOT NULL, doc uuid NOT NULL, encrypted text NOT NULL, PRIMARY KEY(site,doc), FOREIGN KEY(site,doc) REFERENCES records(site,id)
);
CREATE TABLE IF NOT EXISTS outbox(
 message uuid PRIMARY KEY REFERENCES records, captured timestamptz, failures int NOT NULL DEFAULT 0
);
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE IF NOT EXISTS reservations(
 site uuid NOT NULL REFERENCES sites, assignment uuid PRIMARY KEY, account uuid NOT NULL REFERENCES accounts, span tstzrange NOT NULL,
 FOREIGN KEY(site,assignment) REFERENCES records(site,id) DEFERRABLE INITIALLY DEFERRED,
 EXCLUDE USING gist(account WITH =,span WITH &&)
);
COMMIT;
