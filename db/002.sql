BEGIN;
CREATE INDEX IF NOT EXISTS portal_shift_seek ON records(site, ((data->>'start')::bigint), id)
 WHERE kind='shift' AND state='published';
COMMIT;
