BEGIN;
CREATE TABLE IF NOT EXISTS worker_onboarding(
 site uuid NOT NULL,
 worker uuid NOT NULL,
 step smallint NOT NULL DEFAULT 0 CHECK(step BETWEEN 0 AND 3),
 data jsonb NOT NULL DEFAULT '{}',
 submitted boolean NOT NULL DEFAULT false,
 updated timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(site,worker),
 FOREIGN KEY(site,worker) REFERENCES members(site,id)
);
COMMIT;
