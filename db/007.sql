BEGIN;
ALTER TABLE records DROP CONSTRAINT IF EXISTS records_kind_check;
ALTER TABLE records ADD CONSTRAINT records_kind_check CHECK (kind IN ('profile','document','bank','request','shift','application','offer','assignment','event','exception','sheet','change','dispute','rule','period','pay','batch','transfer','result','notice','difference','audit','privacy','career','evaluation'));
CREATE UNIQUE INDEX IF NOT EXISTS records_career_one_per_member ON records(site,worker)
 WHERE kind='career' AND state='active';
CREATE UNIQUE INDEX IF NOT EXISTS records_evaluation_one_per_assignment ON records(site,parent)
 WHERE kind='evaluation';
CREATE UNIQUE INDEX IF NOT EXISTS records_career_media_one_per_purpose ON records(site,worker,(data->>'purpose'))
 WHERE kind='document' AND state<>'archived' AND data->>'purpose' IN ('avatar','cover');
COMMIT;
