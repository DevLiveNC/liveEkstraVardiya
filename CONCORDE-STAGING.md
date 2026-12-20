# Concorde Bafra · private acceptance environment

**Deployment gate:** This local, database-backed acceptance build is not a public application site and does not establish a relationship with the hotel. Only synthetic data may be used for tests. The hosted synthetic pilot, its preview key, public demo and their database are unchanged.

## Before setup

- Obtain written hotel authorization and nominate the authorized HR owner. Agree who administers accounts, candidates’ data notice and lawful processing, retention/deletion, hotel internal checks, and role access. Do not treat the hotel’s public inbox as authorization or an account.
- Confirm the actual peak 15-minute arrivals, shared hotel Wi-Fi behavior, gate desks, scanner devices, physical signage, roster and on-site fallback owner.
- Confirm the department, wage rules, terms and approvers with HR. Bootstrap deliberately creates no wage rule, live vacancies, applicants, worksheets, financial accounts or bank data.
- For real deployments, separately approve private TLS/hosting and network access, a dedicated tenant/database and least-privilege app/migration roles, backup and restore, and a production on-site capacity test. **The current staging mode binds to loopback and intentionally refuses hosted execution**. Testing on multiple physical devices requires an approved private HTTPS environment; never expose or make a public tunnel to this build.

## Install on a private workstation

1. Install Node.js 24 and PostgreSQL 17, then `npm ci --ignore-scripts`. Create a **new empty and disposable** database named `livestaff_concorde_staging` on localhost. Use no other application's instance or credentials. The bootstrap process requires the rights used by the existing migrations, including `btree_gist`. Never point this command at a live dataset.
2. In an owner-only file **outside the checkout**, set `CONCORDE_PRIVATE_STAGING=1`, `DATABASE_URL` (loopback / dedicated database above), `APP_KEY` (unique random 64-character hexadecimal value) and `CONCORDE_STAGING_ACCOUNTS_FILE` (absolute file path). Do not set `DEMO_PASSWORD`, `DIRECT_URL` or `PREVIEW_ACCESS_KEY`. Never commit these files.
3. Put four private synthetic operators in the owner-only JSON file (on Unix mode 0600; on Windows restrict the file's ACL). Format is an array; each object has `role`, `login`, `password`, `display`. Use roles `admin`, `hr`, `lead`, `gate` exactly once, different 20+ character passwords and different login names. No default credentials exist. Remove the bootstrap credentials file after it is imported, and store any needed test credentials securely.
4. Replace `/private/concorde.env` with that environment file path, then run:

       node --env-file=/private/concorde.env --import tsx server/concorde-staging.ts
       npm run build
       node --env-file=/private/concorde.env --import tsx server/index.ts

   Open http://127.0.0.1:4097. The bootstrap applies only existing migrations to the empty database, then creates the one site, one initial department and four test roles. Re-bootstrap refuses populated databases. The server verifies a signed local bootstrap marker and exactly one company/site before listening. Clock: Asia/Nicosia, including summer/winter rules. No default demo seed, cross-site switching, additional sites, bank detail collection or transfer operations.

## Acceptance and recovery

1. Administrator creates a **synthetic** wage rule; lead drafts/requests a test shift; HR approves then publishes. Unpublished vacancies must not appear at `/ilanlar`.
2. Candidate finds the only facility listing; the link preserves the Concorde site when opening login or registration. Complete a synthetic worker profile; HR tests approve/return, eligibility with a synthetic image, offer and candidate confirmation. Repeat role and tenant isolation checks.
3. At the gate use the intended test roster: scan entry, duplicate entry, open/close break, exit, expired/wrong code, lost connection, and logout/revocation. Confirm only a server receipt counts. Retry uncertain outcomes on the **same action**; it returns the first receipt. If the device is offline, do not claim a scan succeeded. Keep authorized/manual exception evidence; a different approver must review it on recovery.
4. Watch HTTP 409/429/5xx, queue depth, response p95, database pool, and per-period counts with no PII or secrets in logs. Benchmarks use PostgreSQL 17 over loopback, not hotel WLAN, camera or Vercel. Limits are per application instance: 900 scan requests/min/IP, 40 scan requests/min/session, 450 other API requests/min/IP. The dedicated current QR route has an 8 KB body limit independent of the legacy action route; throttle thresholds are not capacity promises. Production requires distributed/shared limiting and a pool/load configuration measured under actual network and gate conditions.
5. Rollback: stop the local service, keep the old code intact, and do not rerun bootstrap or reset the test DB. Revert the candidate commit/branch in code; preserve data and return to approved manual attendance whenever status is uncertain. Before any real go-live, rehearse a separately authorized backup restore, credential revocation and server/network rollback. Do not use database resets or manual fabricated attendance events.

### Reproduce the load test

The load test refuses non-staging mode and requires a **fresh separate disposable** database of the above name. It bootstraps and populates that database and does not drop it automatically. Set `CONCORDE_ALLOW_SYNTHETIC_LOAD_TEST=1` in a dedicated load-test env file, then run:

    node --env-file=/private/concorde-load.env --import tsx --test tests/concorde-qr-load.ts

Set `CHROMIUM_PATH` to a working Chromium executable after `npm run build` for actual local listing→login→HR panel browser checks. The benchmark starts all 240 HTTP submissions together per wave (two per worker, 120 worker sessions on one loopback IP) while the app uses an eight-connection local pool. It checks unique committed receipts, role/ownership, expired and revoked codes, throttling isolation and final ledger counts.

## Hosted isolation

After integration into main, the dedicated QR endpoint/limits and optimized scan path remain confined to the private loopback acceptance mode. Hosted pilot authentication, legacy QR actions and its public synthetic demo retain their existing paths. No private database, credentials, or deployment variables are provisioned by this merge.
