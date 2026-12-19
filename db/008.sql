BEGIN;
ALTER TABLE records DROP CONSTRAINT IF EXISTS records_kind_check;
ALTER TABLE records ADD CONSTRAINT records_kind_check CHECK (kind IN ('profile','document','bank','request','shift','application','offer','assignment','event','exception','sheet','change','dispute','rule','period','pay','batch','transfer','result','notice','difference','audit','privacy','career','evaluation','talent','invitation'));
CREATE UNIQUE INDEX IF NOT EXISTS records_talent_one_per_member ON records(site,worker)
 WHERE kind='talent' AND state='active';
CREATE UNIQUE INDEX IF NOT EXISTS records_invitation_one_per_shift ON records(site,parent,worker)
 WHERE kind='invitation';
COMMIT;
