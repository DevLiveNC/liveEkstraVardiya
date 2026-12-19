BEGIN;
CREATE TABLE IF NOT EXISTS worker_recovery_codes(
 account uuid PRIMARY KEY REFERENCES accounts,
 code_hash text NOT NULL,
 expires timestamptz NOT NULL
);
COMMIT;
