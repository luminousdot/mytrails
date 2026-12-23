// Gives someone the coach's tools, takes them away, or gives a coach demo runners or example workouts.
//
//   node --env-file=.env.local scripts/coaching-coach.mjs add someone@example.com "Željko"
//   node --env-file=.env.local scripts/coaching-coach.mjs end someone@example.com
//   node --env-file=.env.local scripts/coaching-coach.mjs demo someone@example.com
//   node --env-file=.env.local scripts/coaching-coach.mjs demos someone@example.com
//   node --env-file=.env.local scripts/coaching-coach.mjs workouts someone@example.com
//   node --env-file=.env.local scripts/coaching-coach.mjs prepare someone@example.com "Željko"
//
// "demo" adds one empty runner; "demos" adds five with a month of training behind them.
// "workouts" puts example workouts in the coach's library.
// "prepare" is for someone who hasn't signed in yet: it makes their account, the coach's role, the
// five demo runners and the example workouts, all or nothing. They sign in to it with a code or Google.
// The name is what runners see on the invite and in their plan.
import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { todayIn } from "../src/lib/coaching/days.ts";
import { addDemoRunners } from "../src/lib/coaching/demo.ts";
import { addExampleWorkouts } from "../src/lib/coaching/examples.ts";
import { addDemo } from "../src/lib/coaching/people.ts";

const [action, email, name] = process.argv.slice(2);
const usage = 'Use: coaching-coach.mjs add <email> "<name>" | end <email> | demo <email> | demos <email> | workouts <email> | prepare <email> "<name>", with DATABASE_URL set.';
if (!["add", "end", "demo", "demos", "workouts", "prepare"].includes(action) || !email || !process.env.DATABASE_URL || (["add", "prepare"].includes(action) && !name?.trim())) {
  console.error(usage);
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
  const userId = rows[0]?.id;
  if (action === "prepare" && userId) {
    console.error(`${email} already has an account. Use add, demos and workouts instead.`);
    process.exitCode = 1;
  } else if (action === "prepare") {
    const id = randomBytes(16).toString("hex");
    await client.query("begin");
    // Marked as verified so Google can join it too. It has no password or session, so only
    // someone who proves they own the address can get in.
    await client.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", role) values ($1, $2, $3, true, now(), now(), 'user')`,
      [id, name.trim(), email.trim().toLowerCase()],
    );
    await client.query("insert into coaching_coaches (user_id, status, name) values ($1, 'active', $2)", [id, name.trim()]);
    const runners = await addDemoRunners(client, id, todayIn(new Date()));
    const workouts = await addExampleWorkouts(client, id);
    await client.query("commit");
    console.log(`${email}: account made, active coach shown as ${name.trim()}, ${runners.added.length} demo runners, ${workouts.added.length} workouts`);
  } else if (!userId) {
    console.error(`No account for ${email}. They need to sign in once first.`);
    process.exitCode = 1;
  } else if (action === "add") {
    await client.query(
      `insert into coaching_coaches (user_id, status, name) values ($1, 'active', $2)
       on conflict (user_id) do update set status = 'active', name = excluded.name`,
      [userId, name.trim()],
    );
    console.log(`${email}: active, shown as ${name.trim()}`);
  } else if (action === "end") {
    await client.query("update coaching_coaches set status = 'ended' where user_id = $1", [userId]);
    console.log(`${email}: ended`);
  } else {
    const { rows: coach } = await client.query("select 1 from coaching_coaches where user_id = $1 and status = 'active'", [userId]);
    if (!coach[0]) {
      console.error(`${email} isn't an active coach. Add them first.`);
      process.exitCode = 1;
    } else if (action !== "demo") {
      const { added, kept } = action === "demos"
        ? await addDemoRunners(client, userId, todayIn(new Date())) : await addExampleWorkouts(client, userId);
      console.log(`${email}: added ${added.join(", ") || "nothing new"}${kept.length ? `; already there: ${kept.join(", ")}` : ""}`);
    } else console.log(`${email}: demo runner ${await addDemo(client, userId)}`);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
