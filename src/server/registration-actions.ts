"use server";

import { redirect } from "next/navigation";
import { Resend } from "resend";
import { getDictionary, hasLocale, localePath } from "../i18n";
import { getSession } from "../lib/auth/session";
import { getRace } from "../lib/races";
import { registrationOrganizer } from "../lib/registration-access";
import { cancelEntry, registerRunner, setRegistrationPaused } from "../lib/registrations";
import { app } from "../resources/app";

export async function submitRegistration(lang: string, slug: string, courseId: string, form: FormData) {
  if (!hasLocale(lang)) return;
  const url = localePath(lang, `/races/${slug}/registration`);
  const race = await getRace(slug);
  if (!race?.registration) redirect(url);
  const course = race.registration.courses.find((item) => item.id === courseId);
  if (!course) redirect(url);
  const session = await getSession();
  if (!session) redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(url)}`);
  const name = String(form.get("name") ?? "").trim();
  const { user } = session;
  if (!name || name.length > 120 || !user.emailVerified || user.email.endsWith(".invalid")) redirect(`${url}?result=invalid`);

  const result = await registerRunner(race, courseId, { id: user.id, name, email: user.email });
  if (result !== "registered") redirect(`${url}?result=${result}`);

  const t = getDictionary(lang).registration;
  const key = process.env.RESEND_API_KEY;
  let confirmedByEmail = false;
  if (key) {
    try {
      const { error } = await new Resend(key).emails.send({
        from: process.env.MAIL_FROM ?? "mytrail.run <onboarding@resend.dev>",
        to: user.email,
        subject: t.confirmationSubject,
        text: `${t.registered}\n\n${race.name} · ${course.name || `${course.km} km`}\n${race.date_start}\n\n${app.baseURL}${localePath(lang, "/my-races")}`,
      });
      confirmedByEmail = !error;
    } catch {
      // The entry is confirmed even if the email provider cannot deliver.
    }
  }
  redirect(`${url}?result=${confirmedByEmail ? "registered" : "emailUnavailable"}`);
}

export async function cancelRunnerRegistration(lang: string, raceId: string, courseId: string) {
  if (!hasLocale(lang)) return;
  const session = await getSession();
  if (session) await cancelEntry(raceId, courseId, session.user.id);
  redirect(localePath(lang, "/my-races"));
}

export async function manageRegistration(lang: string, slug: string, command: "pause" | "resume" | "cancel", form: FormData) {
  if (!hasLocale(lang)) return;
  const race = await getRace(slug);
  if (race && await registrationOrganizer(race)) {
    if (command === "cancel") {
      await cancelEntry(race.id, String(form.get("course") ?? ""), String(form.get("runner") ?? ""));
    } else if (command === "pause" || command === "resume") {
      await setRegistrationPaused(race.id, command === "pause");
    }
  }
  redirect(localePath(lang, `/races/${slug}/registration/manage`));
}
