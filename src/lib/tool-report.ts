import "server-only";

import { fill, getDictionary, localePath, type Locale } from "../i18n";
import { app } from "../resources/app";
import { conditionsFor, estimateHours, fmtTime, plan } from "./fuel";
import { formatDate, formatNumber, toDate } from "./race-utils";
import { getToolRaces } from "./races";
import { shortlist } from "./shoes";
import { TOOL_PATHS, type ToolInput } from "./tool-inputs";
import {
  defaultAidMinutes,
  finishFromIndex,
  finishFromPace,
  hm,
  mss,
  otherRaceFit,
  paceForGoal,
  parseClock,
  seasonBlocks,
} from "./trail-tools";

const DICT_KEY = { pace: "pace", predictor: "predictor", nutrition: "nutrition", season: "season", shoes: "shoes" } as const;

/**
 * The email for one tool's results, rebuilt here from the runner's answers with
 * the same maths the page uses. Plain text: it reads the same in every client.
 */
export async function buildReport(input: ToolInput, lang: Locale): Promise<{ subject: string; text: string }> {
  const t = getDictionary(lang);
  const r = t.tools.report;
  const toolTitle = t.tools[DICT_KEY[input.tool]].title;
  const races = input.tool === "shoes" ? [] : await getToolRaces();
  const race = "slug" in input ? races.find((x) => x.slug === input.slug) : undefined;
  const d = race && "dist" in input ? race.distances[input.dist] : undefined;
  const n = (v: number, digits = 0) => formatNumber(v, lang, digits);
  const day = (iso: string) => formatDate(lang, toDate(iso), { day: "numeric", month: "short", year: "numeric" });

  const lines: string[] = [fill(r.hello, { tool: toolTitle }), ""];
  const courseLine = (km: number, gain: number) =>
    race ? fill(r.course, { course: `${race.name}, ${day(race.date_start)}, ${n(km, 1)} km, ${n(gain)} m D+` }) : fill(r.ownCourse, { km: n(km, 1), gain: n(gain) });

  switch (input.tool) {
    case "pace": {
      const km = race ? d?.distance_km ?? 0 : input.km;
      const gain = race ? d?.elevation_gain_m ?? 0 : input.gain;
      const aidMin = input.aid ?? defaultAidMinutes(km);
      lines.push(courseLine(km, gain), `${t.tools.terrain}: ${t.tools.terrains[input.terrain]}`);
      if (input.mode === "time") {
        const pace = parseClock(input.pace);
        if (pace && km > 0) {
          const e = finishFromPace({ km, gainM: gain, flatPace: pace, terrain: input.terrain, aidMin });
          lines.push(`${t.tools.flatPace}: ${input.pace}`, "", fill(r.times, { good: hm(e.good), likely: hm(e.likely), tough: hm(e.tough) }), fill(r.pace, { pace: mss(e.likely / km) }));
        }
      } else {
        const goal = parseClock(input.goal);
        const need = goal && km > 0 ? paceForGoal(goal * 60, { km, gainM: gain, terrain: input.terrain, aidMin }) : 0;
        lines.push(`${t.tools.pace.goal}: ${input.goal}`, "", need > 0 ? fill(r.needed, { pace: mss(need) }) : t.tools.pace.tooFast);
      }
      break;
    }
    case "predictor": {
      const km = d?.distance_km ?? 0;
      const gain = d?.elevation_gain_m ?? 0;
      lines.push(courseLine(km, gain));
      const pace = parseClock(input.pace);
      const e = km > 0
        ? input.by === "index"
          ? finishFromIndex(km, gain, input.index)
          : pace ? finishFromPace({ km, gainM: gain, flatPace: pace, terrain: input.terrain }) : null
        : null;
      lines.push(input.by === "index" ? `${t.tools.predictor.index}: ${input.index}` : `${t.tools.flatPace}: ${input.pace}`);
      if (e) lines.push("", fill(r.times, { good: hm(e.good), likely: hm(e.likely), tough: hm(e.tough) }), fill(r.pace, { pace: mss(e.likely / km) }));
      if (d?.time_limit_hours) lines.push(fill(t.tools.predictor.cutoff, { h: d.time_limit_hours }));
      break;
    }
    case "nutrition": {
      const km = race ? d?.distance_km ?? 0 : input.km;
      const gain = race ? d?.elevation_gain_m ?? 0 : input.gain;
      const dur = estimateHours(km, gain, input.level);
      const cond = conditionsFor(race?.date_start ?? "2027-05-15", race?.profile?.max_m);
      const p = plan({ dur, wtKg: input.wtKg, cond, tol: input.tol, sweat: null });
      lines.push(
        courseLine(km, gain),
        "",
        fill(r.fuel, { carbs: p.rates.carbHr, fluid: p.rates.fluidHr, salt: p.rates.saltHr, hours: fmtTime(dur) }),
        fill(r.fuelTotal, { carbs: n(p.totals.carb), fluid: n(p.totals.fluid / 1000, 1) }),
      );
      break;
    }
    case "season": {
      if (!race) break;
      const today = new Date().toISOString().slice(0, 10);
      const km = d?.distance_km ?? 0;
      lines.push(courseLine(km, d?.elevation_gain_m ?? 0), "");
      if (race.date_start > today) {
        const blocks = seasonBlocks(today, race.date_start, km);
        for (const b of blocks) lines.push(fill(r.season, { phase: t.tools.season.phases[b.phase], from: day(b.start), to: day(b.end) }));
        const others = input.others.map((s) => races.find((x) => x.slug === s)).filter((x) => x !== undefined);
        if (others.length) {
          lines.push("", `${t.tools.season.others}:`);
          for (const o of others) {
            const fit = otherRaceFit(blocks, o.date_start, o.distances[0]?.distance_km ?? 0, race.date_start);
            lines.push(fill(r.other, { race: o.name, date: day(o.date_start), fit: t.tools.season.fit[fit] }));
          }
        }
      } else lines.push(t.tools.season.past);
      break;
    }
    case "shoes": {
      shortlist(input.answers).forEach(({ shoe }, i) =>
        lines.push(fill(r.shoe, { n: i + 1, brand: shoe.brand, model: shoe.model, weight: n(shoe.weightG), drop: n(shoe.dropMm, 1), heel: n(shoe.heelMm, 1), fore: n(shoe.foreMm, 1) })),
      );
      break;
    }
  }

  lines.push("", t.tools.estimate, "", fill(r.open, { url: `${app.baseURL}${localePath(lang, TOOL_PATHS[input.tool])}` }), "", "—", r.footer);
  return { subject: fill(r.subject, { tool: toolTitle }), text: lines.join("\n") };
}
