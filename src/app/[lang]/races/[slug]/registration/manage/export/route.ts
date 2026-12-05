import { fill, getDictionary, hasLocale } from "../../../../../../../i18n";
import { getRace } from "../../../../../../../lib/races";
import { registrationOrganizer } from "../../../../../../../lib/registration-access";
import { entriesForRace } from "../../../../../../../lib/registrations";

function csvCell(value: string) {
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang } = await params;
  const race = await getRace(slug);
  if (!hasLocale(lang) || !race?.registration || !await registrationOrganizer(race)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  const t = getDictionary(lang).registration;
  const courses = new Map(race.registration.courses.map((course) => [course.id, course.name || fill(t.km, { n: course.km ?? "" })]));
  const entries = await entriesForRace(race.id);
  const rows = [[t.course, t.runner, t.email], ...entries.map((entry) => [
    courses.get(entry.course_id) ?? entry.course_id, entry.name, entry.email,
  ])];
  return new Response("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="start-list.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
