# KIN Railway user import (private local execution)

This utility imports a user CSV into **only** the remote Cloudflare D1 database named `kin_users`.

## 1. Export the source users privately

Create a CSV on your own computer. Do not upload it to GitHub, commit it, or paste password hashes into chat.

The first row must be exactly:

```csv
id,full_name,email,phone,password_hash,role,status,created_at,updated_at
```

Add one row per source user. Keep IDs, email spellings, password hashes, and timestamps exactly as exported. Leave phone blank if the source value is blank. The script maps legacy `engineer` roles to `agent`; `client`, `agent`, and `admin` remain unchanged.

## 2. Run a dry-run first

From the repository root, with Node.js 20+ and Wrangler authenticated to the correct Cloudflare account:

```powershell
node .\scripts\migrate-railway-users-to-d1.mjs --input="C:\private\kin-users.csv"
```

The default is dry-run and makes no database changes.

## 3. Apply the import

Only after reviewing the dry-run and confirming the active Cloudflare account is the KIN account:

```powershell
node .\scripts\migrate-railway-users-to-d1.mjs --input="C:\private\kin-users.csv" --apply
```

The script creates a temporary SQL file outside the repository, executes it against remote D1 database `kin_users`, and removes the temporary file. It does not print password hashes. Existing IDs are not updated; duplicate IDs cause the insert to fail rather than overwrite an account.

## Important checks before running

- Confirm the live D1 `users` table has columns `id, full_name, email, phone, password_hash, role, status, created_at, updated_at`.
- Confirm the live `role` CHECK constraint permits `client`, `agent`, and `admin`, and the `status` constraint permits the source statuses.
- Confirm the destination is empty or that none of the CSV IDs already exist.
- A `google$` placeholder is not a usable password hash. Those users must use Google sign-in with account linking or a password-reset flow.
- Do not delete Railway or the source PostgreSQL database until all six expected users (or the actual CSV row count) are present and authentication has been tested on the Cloudflare deployment.

This is an import utility only. It does not change application routing, Pages bindings, DNS, other D1 databases, or Railway resources.
