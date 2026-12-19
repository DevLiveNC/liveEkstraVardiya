BEGIN;
CREATE TABLE IF NOT EXISTS worker_favorites(
 site uuid NOT NULL,
 worker uuid NOT NULL,
 shift uuid NOT NULL,
 created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(site,worker,shift),
 FOREIGN KEY(site,worker) REFERENCES members(site,id),
 FOREIGN KEY(site,shift) REFERENCES records(site,id)
);
COMMIT;
