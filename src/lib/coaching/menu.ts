import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { getAccess } from "./access";
import { todayIn } from "./days";
import { listAthletes } from "./people";
import { withListedDates } from "./listed";

/** The coach's runners for Home and the switcher, once per request. Empty for anyone who isn't a coach: their page says why. */
export const menuAthletes = cache(async () => {
  // Only for a real visit: reading the session must not run while prefetching.
  await connection();
  const access = await getAccess();
  if (access.kind !== "in" || !access.coach) return [];
  const today = todayIn(new Date());
  return Promise.all((await listAthletes(access.db, access.userId)).map(async (a) => {
    const [race] = a.race ? await withListedDates([a.race]) : [];
    return { id: a.id, name: a.profile.name, demo: a.demo, days: a.profile.days, injuries: a.profile.injuries, race: race && race.day >= today ? { name: race.name, day: race.day, km: race.km, climb: race.climb } : null };
  }));
});
