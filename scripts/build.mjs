import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const out = join(root, "dist");
const excluded = new Set([".git", ".github", "node_modules", "dist", "src", "scripts", "migrations", "supabase", "api", "functions"]);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of await readdir(root)) {
  if (excluded.has(name) || name === "package.json" || name === "wrangler.toml" || name === "wrangler.preview.toml" || name === "CLOUDFLARE_D1_DEPLOYMENT.md" || name === "README.md" || name === "PROJECT_SPEC.md") continue;
  await cp(join(root, name), join(out, name), { recursive: true });
}
console.log("KIN static website copied to dist/ for the Cloudflare Worker.");
