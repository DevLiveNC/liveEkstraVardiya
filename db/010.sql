BEGIN;
ALTER TABLE sites ADD COLUMN IF NOT EXISTS pilot_tier text NOT NULL DEFAULT 'pilot' CHECK(pilot_tier IN ('starter','pilot'));
ALTER TABLE pilot_demo_requests ADD COLUMN IF NOT EXISTS reviewed timestamptz;
CREATE TABLE IF NOT EXISTS platform_bulletins(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), site uuid REFERENCES sites,
 author uuid NOT NULL REFERENCES members(id),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 320),
 created timestamptz NOT NULL DEFAULT now(),
 expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS platform_bulletins_active ON platform_bulletins(site,expires DESC);
CREATE INDEX IF NOT EXISTS records_shift_scope ON records(site,dept,state) WHERE kind='shift';
CREATE INDEX IF NOT EXISTS records_worker_application_parent ON records(site,worker,parent) WHERE kind='application';
CREATE INDEX IF NOT EXISTS records_scope_cursor ON records(site,created DESC,id DESC);
COMMIT;
