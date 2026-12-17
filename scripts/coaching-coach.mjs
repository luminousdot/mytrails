// Gives someone the coach's tools, or takes them away.
//
//   node --env-file=.env.local scripts/coaching-coach.mjs add someone@example.com
//   node --env-file=.env.local scripts/coaching-coach.mjs end someone@example.com
import { Client } from "pg";

const [action, email] = process.argv.slice(2);
const status = { add: "active", end: "ended" }[action];
if (!status || !email || !process.env.DATABASE_URL) {
  console.error("Use: coaching-coach.mjs add|end <email>, with DATABASE_URL set.");
  process.exit(1);
}
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  console.log(`Database: ${new URL(process.env.DATABASE_URL).host}`);
  const { rows: accounts } = await client.query(`select to_regclass('"user"') as name`);
  const { rows } = accounts[0].name
    ? await client.query('select id from "user" where lower(email) = lower($1)', [email])
    : { rows: [] };
  if (!rows[0]) {
    console.error(`No account for ${email}. They need to sign in once first.`);
    process.exitCode = 1;
  } else {
    await client.query(
      `insert into coaching_coaches (user_id, status) values ($1, $2)
       on conflict (user_id) do update set status = excluded.status`,
      [rows[0].id, status],
    );
    console.log(`${email}: ${status}`);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
