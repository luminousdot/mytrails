// Creates or updates the coaching tables. Each file in db/coaching/ runs once,
// in order, in its own transaction.
//
//   node --env-file=.env.local scripts/coaching-migrate.mjs        shows what would run
//   node --env-file=.env.local scripts/coaching-migrate.mjs --yes  runs it
import { readdirSync, readFileSync } from "node:fs";
import { Client } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const folder = new URL("../db/coaching/", import.meta.url);
const client = new Client({ connectionString: url });
await client.connect();
try {
  console.log(`Database: ${new URL(url).host}`);
  const { rows: table } = await client.query("select to_regclass('coaching_migrations') as name");
  const { rows: run } = table[0].name ? await client.query("select name from coaching_migrations") : { rows: [] };
  const done = new Set(run.map((r) => r.name));
  const files = readdirSync(folder).filter((f) => f.endsWith(".sql") && !done.has(f)).sort();

  if (!files.length) console.log("Nothing to run.");
  else if (!process.argv.includes("--yes")) console.log(`Would run: ${files.join(", ")}\nAdd --yes to run.`);
  else {
    await client.query("create table if not exists coaching_migrations (name text primary key, run_at timestamptz not null default now())");
    for (const file of files) {
      await client.query("begin");
      try {
        await client.query(readFileSync(new URL(file, folder), "utf8"));
        await client.query("insert into coaching_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (e) {
        await client.query("rollback");
        throw new Error(`${file} failed, nothing from it was kept: ${e.message}`);
      }
      console.log(`Ran ${file}`);
    }
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
