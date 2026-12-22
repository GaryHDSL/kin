import pg from "pg";

for (const key of ["DATABASE_URL", "DATABASE_ADMIN_URL", "MIGRATION_DATABASE_URL"]) {
  let connectionString = process.env[key];
  if (!connectionString) {
    console.log(key, "NOT CONFIGURED");
    continue;
  }
  try {
    const url = new URL(connectionString);
    url.searchParams.delete("sslmode");
    if (url.searchParams.get("sslrootcert")?.toLowerCase() === "system") url.searchParams.delete("sslrootcert");
    connectionString = url.toString();
  } catch {}
  const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();
    const result = await client.query(
      `SELECT current_user AS role,
        has_schema_privilege(current_user, 'public', 'CREATE') AS can_create,
        (SELECT tableowner FROM pg_tables WHERE schemaname='public' AND tablename='users') AS users_owner,
        has_table_privilege(current_user, 'public.users', 'SELECT,INSERT,UPDATE,DELETE,REFERENCES,TRIGGER') AS users_access,
        has_table_privilege(current_user, 'public.users', 'UPDATE') AS can_update_users,
        has_table_privilege(current_user, 'public.agent_applications', 'UPDATE') AS can_update_agent_applications,
        COALESCE((SELECT pg_has_role(current_user, tableowner, 'USAGE') FROM pg_tables WHERE schemaname='public' AND tablename='users'), false) AS can_act_as_users_owner,
        to_regclass('public.content_pages') IS NOT NULL AS has_content_pages,
        to_regclass('public.site_navigation') IS NOT NULL AS has_site_navigation`
    );
    console.log(key, result.rows[0]);
  } catch (error) {
    console.log(key, "FAILED:", error.message);
  } finally {
    await client.end().catch(() => {});
  }
}
