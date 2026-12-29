# Migrations outside the main folder

SQL that belongs to the hosted database's history but not to a fresh installation. `tests/launch-reset-database.mjs`
and `tests/database.mjs` run these files against an embedded PostgreSQL. Do not apply them to a new database.

- `20260914093239_preserve_legacy_schema.sql` runs before the first migration on a database that still has the older app's tables.
- `pre-history-tables.sql` lists the tables that existed before the migration history (reference).
- `hosted-only/` holds migrations that were applied directly to the hosted database.
