#!/usr/bin/env node
/**
 * Secure one-time Railway/PostgreSQL -> Cloudflare D1 user import for KIN.
 *
 * The CSV is private local input and must never be committed to Git.
 * Default mode is dry-run. Pass --apply to write to the remote D1 database.
 *
 * Required CSV headers:
 * id,full_name,email,phone,password_hash,role,status,created_at,updated_at
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const DATABASE = "kin_users"; // Deliberately fixed: never target another D1 database.
const required = ["id", "full_name", "email", "phone", "password_hash", "role", "status", "created_at", "updated_at"];
const input = process.argv.find((arg) => arg.startsWith("--input="))?.slice("--input=".length);
const apply = process.argv.includes("--apply");

function parseCsv(source) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field.length === 0) quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function sql(value) {
  return "'" + String(value ?? "").replaceAll("'", "''") + "'";
}
function fail(message) { console.error("ERROR: " + message); process.exit(1); }

if (!input) fail("Provide --input=PATH to a private CSV export.");
if (!fs.existsSync(input)) fail("CSV file not found: " + input);

let matrix;
try { matrix = parseCsv(fs.readFileSync(input, "utf8").replace(/^\uFEFF/, "")); }
catch (error) { fail(error.message); }
if (matrix.length < 2) fail("CSV must contain a header and at least one user row.");

const headers = matrix[0].map((h) => h.trim());
if (headers.length !== required.length || required.some((h, i) => headers[i] !== h)) {
  fail("CSV headers must be exactly: " + required.join(","));
}
const users = matrix.slice(1).map((values, index) => {
  if (values.length !== required.length) fail("CSV row " + (index + 2) + " has " + values.length + " columns; expected " + required.length + ".");
  const u = Object.fromEntries(required.map((key, i) => [key, values[i]]));
  for (const key of ["id", "full_name", "email", "password_hash", "role", "status", "created_at", "updated_at"]) {
    if (!u[key]?.trim()) fail("CSV row " + (index + 2) + " is missing " + key + ".");
  }
  if (!/^[0-9a-f-]{36}$/i.test(u.id)) fail("Invalid UUID in CSV row " + (index + 2) + ".");
  const sourceRole = u.role.trim().toLowerCase();
  if (!["client", "agent", "engineer", "admin"].includes(sourceRole)) fail("Unsupported role in CSV row " + (index + 2) + ".");
  u.role = sourceRole === "engineer" ? "agent" : sourceRole;
  u.status = u.status.trim().toLowerCase();
  if (!["active", "pending", "disabled"].includes(u.status)) fail("Unsupported status in CSV row " + (index + 2) + ".");
  u.email = u.email.trim();
  return u;
});

const ids = users.map((u) => u.id);
const emails = users.map((u) => u.email.toLowerCase());
if (new Set(ids).size !== ids.length) fail("Duplicate user IDs found in the CSV.");
if (new Set(emails).size !== emails.length) fail("Duplicate email addresses found in the CSV.");

const roleCounts = users.reduce((acc, u) => (acc[u.role] = (acc[u.role] || 0) + 1, acc), {});
const placeholders = users.filter((u) => u.password_hash.startsWith("google$")).length;
console.log("KIN user migration validation");
console.log("Target: Cloudflare D1 database " + DATABASE + " (remote)");
console.log("Rows: " + users.length);
console.log("Roles after mapping: " + Object.entries(roleCounts).map(([k, v]) => k + "=" + v).join(", "));
console.log("Google-only placeholder hashes: " + placeholders + " (these accounts need Google sign-in linking or password reset)");
console.log("Existing rows are never updated: duplicate primary keys will make the import fail.");

if (!apply) {
  console.log("\nDRY RUN ONLY — no database changes made.");
  console.log("Review the CSV, then rerun with --apply to insert these rows.");
  process.exit(0);
}

const values = users.map((u) => "(" + required.map((key) => sql(u[key])).join(", ") + ")").join(",\n");
const statement = "INSERT INTO users (id, full_name, email, phone, password_hash, role, status, created_at, updated_at) VALUES\n" + values + ";\n";
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kin-user-migration-"));
const sqlPath = path.join(tempDir, "insert-users.sql");
try {
  fs.writeFileSync(sqlPath, statement, { encoding: "utf8", mode: 0o600 });
  const executable = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(executable, ["wrangler", "d1", "execute", DATABASE, "--remote", "--file", sqlPath], {
    stdio: "inherit",
    shell: process.platform === "win32"
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Wrangler exited with status " + result.status + ".");
  console.log("\nImport command completed. Verify the row count in Cloudflare D1 before switching traffic.");
} catch (error) {
  console.error("\nImport did not complete successfully: " + error.message);
  process.exitCode = 1;
} finally {
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
}
