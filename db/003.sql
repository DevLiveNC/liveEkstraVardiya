BEGIN;
CREATE TABLE IF NOT EXISTS pilot_demo_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 sample_name text NOT NULL CHECK(sample_name ~ '^TEST TESIS [0-9]{2,6}$'),
 category text NOT NULL CHECK(category IN ('hotel','restaurant','event','catering','casino')),
 facility_count integer NOT NULL CHECK(facility_count BETWEEN 1 AND 20),
 created timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT pilot_demo_unique UNIQUE(sample_name,category,facility_count)
);
COMMIT;
